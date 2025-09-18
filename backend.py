from flask import Flask, request, jsonify
import os
from werkzeug.utils import secure_filename
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = 'labeled_faces'
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

@app.route('/api/add-person', methods=['POST'])
def add_person():
    name = request.form.get('name')
    image = request.files.get('image')

    if not name or not image:
        return jsonify({'message': 'Name and image are required.'}), 400

    safe_name = secure_filename(name)
    person_folder = os.path.join(app.config['UPLOAD_FOLDER'], safe_name)
    os.makedirs(person_folder, exist_ok=True)

    existing_files = os.listdir(person_folder)
    new_index = len(existing_files) + 1
    filename = f'{new_index}.jpg'
    filepath = os.path.join(person_folder, filename)
    image.save(filepath)

    return jsonify({'message': f"✅ {name} added successfully as {filename}"}), 200

# ✅ New API route to get all labels (folder names)
@app.route('/api/labels', methods=['GET'])
def get_labels():
    labels_path = app.config['UPLOAD_FOLDER']
    try:
        labels = [
            name for name in os.listdir(labels_path)
            if os.path.isdir(os.path.join(labels_path, name))
        ]
        return jsonify(labels)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)
