// State Management
let allUpdates = [];
let currentFilter = 'all';
let searchQuery = '';

// Load Bookmarks from LocalStorage
let bookmarkedIds = new Set(
    JSON.parse(localStorage.getItem('twinkle_bookmarks') || '[]')
);

// Popular tags keywords list to scan for
const RELEVANT_KEYWORDS = [
    'Gemini', 'AI', 'Generative', 'SQL', 'Autoscaling', 
    'Security', 'IAM', 'Quota', 'Preview', 'GA', 'JDBC'
];

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const searchInput = document.getElementById('search-input');
const filtersContainer = document.getElementById('filters-container');
const loadingSkeleton = document.getElementById('loading-skeleton');
const errorContainer = document.getElementById('error-container');
const errorMessage = document.getElementById('error-message');
const errorRetryBtn = document.getElementById('error-retry-btn');
const emptyContainer = document.getElementById('empty-container');
const emptyTitle = document.getElementById('empty-title');
const emptyDesc = document.getElementById('empty-desc');
const notesFeed = document.getElementById('notes-feed');

// Stats Elements
const statTotalVal = document.querySelector('#stat-total .stat-value');
const statFeaturesVal = document.querySelector('#stat-features .stat-value');
const statIssuesVal = document.querySelector('#stat-issues .stat-value');
const statChangesVal = document.querySelector('#stat-changes .stat-value');

// Distribution Bar Elements
const distLabels = document.getElementById('distribution-labels');
const distFeaturesBar = document.querySelector('.dist-features');
const distIssuesBar = document.querySelector('.dist-issues');
const distChangesBar = document.querySelector('.dist-changes');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-text');
const charCountBadge = document.getElementById('char-count');
const lengthWarning = document.getElementById('length-warning');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const closeModalBtn = document.getElementById('close-modal-btn');

// Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    generateStarrySky();
    fetchReleaseNotes();
    setupEventListeners();
});

// Generate Random Twinkling Stars in Background
function generateStarrySky() {
    const starrySky = document.getElementById('starry-sky');
    if (!starrySky) return;
    
    starrySky.innerHTML = '';
    const numStars = 45;
    
    for (let i = 0; i < numStars; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        
        // Randomize size, position, and animation timing
        const size = Math.random() * 2.2 + 1; // 1px to 3.2px
        const left = Math.random() * 100;
        const top = Math.random() * 100;
        const delay = Math.random() * 6; // up to 6s delay
        const duration = Math.random() * 4 + 3; // 3s to 7s twinkle duration
        
        star.style.width = `${size}px`;
        star.style.height = `${size}px`;
        star.style.left = `${left}%`;
        star.style.top = `${top}%`;
        star.style.animationDelay = `${delay}s`;
        star.style.animationDuration = `${duration}s`;
        
        starrySky.appendChild(star);
    }
}

// Event Listeners Setup
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    errorRetryBtn.addEventListener('click', fetchReleaseNotes);
    
    // Filter Pills (All, Features, Issues, Changes, Bookmarks)
    filtersContainer.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (pill) {
            document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentFilter = pill.dataset.filter;
            applyFiltersAndSearch();
        }
    });

    // Search Input
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchQuery = e.target.value.trim().toLowerCase();
            applyFiltersAndSearch();
        }, 150);
    });

    // Tweet Textarea Typing
    tweetTextarea.addEventListener('input', updateCharCount);

    // Modal Close
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    // Copy & Publish Tweet
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    publishTweetBtn.addEventListener('click', publishTweetToX);
}

// Fetch Release Notes
async function fetchReleaseNotes() {
    showLoadingState();
    
    try {
        const response = await fetch('/api/release-notes');
        const result = await response.json();
        
        if (result.status === 'success') {
            allUpdates = result.data;
            updateStatsDashboard(allUpdates);
            applyFiltersAndSearch();
            showToast('Synchronized with BigQuery Feed!');
        } else {
            showErrorState(result.message || 'Server failed to process release notes.');
        }
    } catch (err) {
        showErrorState(err.message || 'Network error occurred while fetching release notes.');
    } finally {
        hideLoadingSpinner();
    }
}

// Update Stats Board & Category Distribution
function updateStatsDashboard(updates) {
    const total = updates.length;
    const features = updates.filter(item => item.type === 'Feature').length;
    const issues = updates.filter(item => item.type === 'Issue' || item.type === 'Restore').length;
    const changes = total - (features + issues);
    
    animateCounter(statTotalVal, total);
    animateCounter(statFeaturesVal, features);
    animateCounter(statIssuesVal, issues);
    animateCounter(statChangesVal, changes);

    // Calculate Percentages for Distribution Bar
    if (total > 0) {
        const featPct = Math.round((features / total) * 100);
        const issuePct = Math.round((issues / total) * 100);
        const changePct = 100 - (featPct + issuePct); // Ensure it adds up to exactly 100%

        distLabels.textContent = `Features: ${featPct}% | Issues: ${issuePct}% | Changes: ${changePct}%`;
        distFeaturesBar.style.width = `${featPct}%`;
        distIssuesBar.style.width = `${issuePct}%`;
        distChangesBar.style.width = `${changePct}%`;
    } else {
        distLabels.textContent = 'Features: 0% | Issues: 0% | Changes: 0%';
        distFeaturesBar.style.width = '0%';
        distIssuesBar.style.width = '0%';
        distChangesBar.style.width = '0%';
    }
}

// Smooth Number Counter Animation
function animateCounter(element, targetValue) {
    let currentValue = 0;
    const duration = 600;
    const stepTime = Math.max(Math.floor(duration / (targetValue || 1)), 15);
    const increment = Math.ceil(targetValue / (duration / stepTime));
    
    if (targetValue === 0) {
        element.textContent = '0';
        return;
    }

    const timer = setInterval(() => {
        currentValue += increment;
        if (currentValue >= targetValue) {
            element.textContent = targetValue;
            clearInterval(timer);
        } else {
            element.textContent = currentValue;
        }
    }, stepTime);
}

// Bookmark / Favorite toggling system
function toggleBookmark(id) {
    const starBtn = document.querySelector(`.btn-bookmark[data-id="${id}"]`);
    
    if (bookmarkedIds.has(id)) {
        bookmarkedIds.delete(id);
        if (starBtn) starBtn.classList.remove('starred');
        showToast('Bookmark removed');
    } else {
        bookmarkedIds.add(id);
        if (starBtn) starBtn.classList.add('starred');
        showToast('Added to bookmarks!');
    }
    
    // Save to LocalStorage
    localStorage.setItem('twinkle_bookmarks', JSON.stringify([...bookmarkedIds]));
    
    // If we are currently viewing bookmarks, re-apply filter to hide unstarred cards instantly
    if (currentFilter === 'starred') {
        applyFiltersAndSearch();
    }
}

// Filter and Search logic
function applyFiltersAndSearch() {
    let filtered = allUpdates;

    // Apply category pill filter
    if (currentFilter === 'starred') {
        filtered = filtered.filter(item => bookmarkedIds.has(item.id));
    } else if (currentFilter !== 'all') {
        filtered = filtered.filter(item => item.type === currentFilter);
    }

    // Apply search query keyword filter
    if (searchQuery) {
        filtered = filtered.filter(item => {
            return item.date.toLowerCase().includes(searchQuery) ||
                   item.type.toLowerCase().includes(searchQuery) ||
                   item.text.toLowerCase().includes(searchQuery);
        });
    }

    // Render resulting items
    renderReleaseNotes(filtered);
}

// Render Release Notes Timeline
function renderReleaseNotes(updates) {
    notesFeed.innerHTML = '';
    
    if (updates.length === 0) {
        notesFeed.classList.add('hidden');
        emptyContainer.classList.remove('hidden');
        
        // Custom empty messages depending on what filter is active
        if (currentFilter === 'starred') {
            emptyTitle.textContent = 'No bookmarks saved';
            emptyDesc.textContent = 'Click the star icon (★) on any release card to save updates here.';
        } else {
            emptyTitle.textContent = 'No updates found';
            emptyDesc.textContent = 'Try refining your search keyword or selecting a different category.';
        }
        return;
    }
    
    emptyContainer.classList.add('hidden');
    notesFeed.classList.remove('hidden');

    // Group updates by date
    const grouped = {};
    updates.forEach(item => {
        if (!grouped[item.date]) {
            grouped[item.date] = [];
        }
        grouped[item.date].push(item);
    });

    // Generate timeline elements
    for (const [date, items] of Object.entries(grouped)) {
        const groupEl = document.createElement('div');
        groupEl.className = 'feed-group';

        const dateCol = document.createElement('div');
        dateCol.className = 'feed-date-column';
        dateCol.innerHTML = `
            <div class="date-badge">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                    <line x1="16" y1="2" x2="16" y2="6"/>
                    <line x1="8" y1="2" x2="8" y2="6"/>
                    <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <span>${date}</span>
            </div>
        `;

        const cardsCol = document.createElement('div');
        cardsCol.className = 'feed-cards-column';

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'update-card';
            
            // CSS badge styling
            let badgeClass = 'badge-update';
            const typeLower = item.type.toLowerCase();
            if (typeLower.includes('feature')) {
                badgeClass = 'badge-feature';
            } else if (typeLower.includes('issue') || typeLower.includes('restore')) {
                badgeClass = 'badge-issue';
            } else if (typeLower.includes('change') || typeLower.includes('update')) {
                badgeClass = 'badge-change';
            }

            const isStarred = bookmarkedIds.has(item.id);

            // Extract tags for tags rendering
            const tagsHtml = generateTagsHtml(item.text);

            card.innerHTML = `
                <div class="update-card-header">
                    <span class="badge ${badgeClass}">${item.type}</span>
                    <div class="header-meta-actions">
                        <!-- Star / Bookmark Button -->
                        <button class="btn-bookmark ${isStarred ? 'starred' : ''}" data-id="${item.id}" title="Bookmark this update">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                            </svg>
                        </button>
                        <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="entry-link" title="Open Official Release Notes Anchor">
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                                <polyline points="15 3 21 3 21 9"/>
                                <line x1="10" y1="14" x2="21" y2="3"/>
                            </svg>
                        </a>
                    </div>
                </div>
                <div class="update-card-body">
                    ${item.html}
                    <!-- Clickable Tags (New Feature) -->
                    ${tagsHtml}
                </div>
                <div class="update-card-footer">
                    <button class="btn-tweet-action" data-id="${item.id}" title="Share this release update on X/Twitter">
                        <svg viewBox="0 0 24 24" width="14" height="14">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            `;

            // Bind Bookmark Star trigger
            card.querySelector('.btn-bookmark').addEventListener('click', (e) => {
                e.stopPropagation();
                toggleBookmark(item.id);
            });

            // Bind Tweet composer
            card.querySelector('.btn-tweet-action').addEventListener('click', () => {
                openTweetModal(item);
            });

            // Bind click listener to dynamically generated tags
            card.querySelectorAll('.tag-chip').forEach(chip => {
                chip.addEventListener('click', (e) => {
                    const tagText = e.target.dataset.tag;
                    triggerTagSearch(tagText);
                });
            });

            cardsCol.appendChild(card);
        });

        groupEl.appendChild(dateCol);
        groupEl.appendChild(cardsCol);
        notesFeed.appendChild(groupEl);
    }
}

// Generate tags HTML by scanning keywords inside the update description
function generateTagsHtml(text) {
    const foundTags = [];
    const textLower = text.toLowerCase();
    
    RELEVANT_KEYWORDS.forEach(kw => {
        if (textLower.includes(kw.toLowerCase())) {
            foundTags.push(kw);
        }
    });

    if (foundTags.length === 0) return '';

    const chips = foundTags.map(tag => `<span class="tag-chip" data-tag="${tag}">#${tag}</span>`).join('');
    return `<div class="update-tags-container">${chips}</div>`;
}

// Clicking a tag fills out the search box and filters results
function triggerTagSearch(keyword) {
    searchInput.value = keyword;
    searchQuery = keyword.toLowerCase();
    applyFiltersAndSearch();
    
    // Smooth scroll page back to filter/search section
    const controls = document.querySelector('.controls-section');
    if (controls) {
        controls.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

// Prepare and Open Tweet Composer
function openTweetModal(item) {
    const prefix = `📢 BigQuery [${item.type}] (${item.date}):\n`;
    const suffix = `\n\nSource: ${item.link}`;
    const maxTweetLen = 280;
    
    // Space remaining for description
    const spaceForBody = maxTweetLen - prefix.length - suffix.length;
    
    let description = item.text;
    if (description.length > spaceForBody) {
        description = description.slice(0, spaceForBody - 3) + '...';
    }
    
    const defaultTweetContent = `${prefix}${description}${suffix}`;
    
    tweetTextarea.value = defaultTweetContent;
    updateCharCount();
    
    tweetModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

// Close Tweet Composer
function closeTweetModal() {
    tweetModal.classList.remove('active');
    document.body.style.overflow = '';
}

// Update Character Counts
function updateCharCount() {
    const length = tweetTextarea.value.length;
    charCountBadge.textContent = `${length} / 280`;
    
    if (length > 280) {
        charCountBadge.className = 'char-count-badge limit-exceeded';
        lengthWarning.classList.remove('hidden');
        publishTweetBtn.disabled = true;
        publishTweetBtn.style.opacity = '0.5';
        publishTweetBtn.style.cursor = 'not-allowed';
    } else {
        lengthWarning.classList.add('hidden');
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = '1';
        publishTweetBtn.style.cursor = 'pointer';
        
        if (length >= 250) {
            charCountBadge.className = 'char-count-badge limit-close';
        } else {
            charCountBadge.className = 'char-count-badge';
        }
    }
}

// Copy Tweet Text
async function copyTweetToClipboard() {
    try {
        await navigator.clipboard.writeText(tweetTextarea.value);
        showToast('Tweet copied to clipboard!');
    } catch (err) {
        showToast('Failed to copy text.');
    }
}

// Open X share tab
function publishTweetToX() {
    const tweetText = tweetTextarea.value;
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    closeTweetModal();
}

// UI State Switch Helpers
function showLoadingState() {
    loadingSkeleton.classList.remove('hidden');
    notesFeed.classList.add('hidden');
    errorContainer.classList.add('hidden');
    emptyContainer.classList.add('hidden');
    
    const spinner = refreshBtn.querySelector('.spinner-icon');
    if (spinner) spinner.classList.add('loading');
    refreshBtn.disabled = true;
}

function hideLoadingSpinner() {
    loadingSkeleton.classList.add('hidden');
    
    const spinner = refreshBtn.querySelector('.spinner-icon');
    if (spinner) spinner.classList.remove('loading');
    refreshBtn.disabled = false;
}

function showErrorState(msg) {
    errorContainer.classList.remove('hidden');
    notesFeed.classList.add('hidden');
    loadingSkeleton.classList.add('hidden');
    emptyContainer.classList.add('hidden');
    errorMessage.textContent = msg;
}

// Display Toast Notifications
function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.remove('hidden');
    // Force DOM repaint
    toast.offsetHeight;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 300);
    }, 2200);
}
