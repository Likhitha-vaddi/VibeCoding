import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html(html_str):
    if not html_str:
        return ""
    # Strip HTML tags
    clean = re.sub(r'<[^>]+>', '', html_str)
    # Decode basic HTML entities
    clean = clean.replace('&nbsp;', ' ')
    clean = clean.replace('&amp;', '&')
    clean = clean.replace('&lt;', '<')
    clean = clean.replace('&gt;', '>')
    clean = clean.replace('&quot;', '"')
    clean = clean.replace('&#39;', "'")
    # Normalize whitespaces
    clean = ' '.join(clean.split())
    return clean

def parse_release_notes():
    req = urllib.request.Request(
        FEED_URL,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()

    # Parse XML
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    all_updates = []

    for entry in entries:
        date_str = entry.find('atom:title', ns).text.strip()
        updated_str = entry.find('atom:updated', ns).text.strip()
        link_str = entry.find('atom:link', ns).attrib.get('href', '').strip()
        id_str = entry.find('atom:id', ns).text.strip()
        content_element = entry.find('atom:content', ns)
        
        content_html = content_element.text if content_element is not None else ""
        
        # Split content_html by <h3> tags
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        
        if len(parts) <= 1:
            # Single update without h3 tag
            plain_text = clean_html(content_html)
            all_updates.append({
                'id': f"{id_str}_0",
                'date': date_str,
                'updated': updated_str,
                'link': link_str,
                'type': 'Update',
                'html': content_html.strip(),
                'text': plain_text
            })
        else:
            # Multiple updates inside one day
            idx = 0
            for i in range(1, len(parts), 2):
                update_type = parts[i].strip()
                update_html = parts[i+1].strip() if i+1 < len(parts) else ""
                
                # Check if this update has content or type
                if not update_type and not update_html:
                    continue
                
                plain_text = clean_html(update_html)
                
                all_updates.append({
                    'id': f"{id_str}_{idx}",
                    'date': date_str,
                    'updated': updated_str,
                    'link': link_str,
                    'type': update_type,
                    'html': update_html,
                    'text': plain_text
                })
                idx += 1

    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        notes = parse_release_notes()
        return jsonify({
            'status': 'success',
            'data': notes
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
