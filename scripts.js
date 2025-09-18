const imageUpload = document.getElementById('personImage');
const startWebcamBtn = document.getElementById('startWebcam');
const stopWebcamBtn = document.getElementById('stopWebcam');
const webcam = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const resultsList = document.getElementById('resultsList');

const ctx = canvas.getContext('2d', { willReadFrequently: true });
let webcamStream = null;
let faceMatcher = null;
let modelsLoaded = false;
let attendanceSet = new Set(); // prevent duplicates

// 📦 Load face-api models and labeled faces
async function initFaceApi() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
    faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
    faceapi.nets.faceRecognitionNet.loadFromUri('/models')
  ]);

  console.log('✅ Models loaded');

  const labeledDescriptors = await loadLabeledImages();
  faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);
  console.log('✅ faceMatcher initialized');

  modelsLoaded = true;
}

initFaceApi();

// 📸 Image Upload
imageUpload.addEventListener('change', (e) => {
  stopWebcam(); // turn off webcam
  const file = e.target.files[0];
  if (!file || !modelsLoaded) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      recognizeFaces();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// 🎥 Start Webcam
// startWebcamBtn.addEventListener('click', async () => {
//   stopWebcam();

//   try {
//     webcamStream = await navigator.mediaDevices.getUserMedia({ video: true });
//     webcam.srcObject = webcamStream;

//     webcam.style.display = 'block';
//     stopWebcamBtn.disabled = false;
//     startWebcamBtn.disabled = true;

//     requestAnimationFrame(updateCanvasFromVideo);
//   } catch (err) {
//     alert('Failed to access webcam: ' + err);
//   }
// });





startWebcamBtn.addEventListener('click', async () => {
  stopWebcam(); // Just in case

  try {
    webcamStream = await navigator.mediaDevices.getUserMedia({ video: true });
    webcam.srcObject = webcamStream;
    webcam.style.display = 'block';

    // Wait for the video to start playing

    // webcam.onloadedmetadata = () => {
    //   canvas.width = webcam.videoWidth;
    //   canvas.height = webcam.videoHeight;

    //   stopWebcamBtn.disabled = false;
    //   startWebcamBtn.disabled = true;

    //   // Start drawing to canvas and recognizing
    //   requestAnimationFrame(updateCanvasFromVideo);
    // };


    webcam.onloadeddata = () => {
      canvas.width = webcam.videoWidth;
      canvas.height = webcam.videoHeight;

      // console.log("🎥 Webcam loaded:", webcam.videoWidth, webcam.videoHeight);

      stopWebcamBtn.disabled = false;
      startWebcamBtn.disabled = true;

      // Start recognition loop AFTER video has started rendering
      requestAnimationFrame(updateCanvasFromVideo);
    };



    webcam.play(); // Start video playback
  } catch (err) {
    alert('Failed to access webcam: ' + err);
  }
});


// 🛑 Stop Webcam
stopWebcamBtn.addEventListener('click', () => stopWebcam());

function stopWebcam() {
  if (webcamStream) {
    webcamStream.getTracks().forEach(track => track.stop());
    webcamStream = null;
  }
  webcam.srcObject = null;
  stopWebcamBtn.disabled = true;
  startWebcamBtn.disabled = false;
}

// 🖼️ Draw webcam video to canvas continuously
function updateCanvasFromVideo() {
  if (webcamStream && modelsLoaded) {
    canvas.width = webcam.videoWidth;
    canvas.height = webcam.videoHeight;
    ctx.drawImage(webcam, 0, 0, canvas.width, canvas.height);


    // console.log('📸 Drawing video frame to canvas');
    // ctx.fillStyle = 'rgba(255,0,0,0.1)';
    // ctx.fillRect(0, 0, canvas.width, canvas.height);


    // console.log("📐 canvas size:", canvas.width, canvas.height);
    // console.log("🎥 webcam size:", webcam.videoWidth, webcam.videoHeight);



    recognizeFaces();
    requestAnimationFrame(updateCanvasFromVideo);
  }
}



async function getLabels() {
  try {
    const response = await fetch('http://localhost:5000/api/labels');
    if (!response.ok) {
      throw new Error('Failed to fetch labels');
    }

    const labels = await response.json();

    // console.log('Fetched labels:', labels);
    // console.log('Type:', typeof labels);
    // console.log('Is array:', Array.isArray(labels));

    return labels;
  } catch (error) {
    console.error('❌ Error fetching labels:', error);
    return [];
  }
}



// 🧠 Recognize faces on canvas
async function recognizeFaces() {
  if (!modelsLoaded || !faceMatcher) {
    console.log("module not loaded");
    return;
  }


  const detectionOptions = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,         // options: 160, 320, 416, 512 – larger = better accuracy
    scoreThreshold: 0.3     // lower = more likely to detect faint/unclear faces
  });




  // console.log("🧠 Running face detection on canvas...");


  // const detections = await faceapi
  //   .detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions())
  //   .withFaceLandmarks()
  //   .withFaceDescriptors();


  const detections = await faceapi
    .detectAllFaces(canvas, detectionOptions)
    .withFaceLandmarks()
    .withFaceDescriptors();



  // console.log("🔍 Detections found:", detections.length);



  resultsList.innerHTML = '';

  if (detections.length === 0) {
    const li = document.createElement('li');
    li.textContent = '😕 No face detected';
    resultsList.appendChild(li);
    return;
  }

  const resizedDetections = faceapi.resizeResults(detections, {
    width: canvas.width,
    height: canvas.height
  });

  resizedDetections.forEach(detection => {
    const bestMatch = faceMatcher.findBestMatch(detection.descriptor);
    const name = bestMatch.label === 'unknown' ? '❌ Unknown' : `✅ ${bestMatch.label}`;


    // console.log("🆔 Best match:", bestMatch.toString());



    const li = document.createElement('li');
    li.textContent = name;
    resultsList.appendChild(li);



    if (!attendanceSet.has(name)) {
      attendanceSet.add(name);

      const li = document.createElement('li');
      li.textContent = name;
      resultsList.appendChild(li);
    }
  });
}

// 📂 Load labeled face images from static folder
async function loadLabeledImages() {
  // const labels = ['Bill_Gates']; // you can replace with dynamic logic if needed

  const labels = await getLabels();



  // console.log('DEBUG: labels before map:', labels);
  // console.log('DEBUG: typeof labels:', typeof labels);
  // console.log('DEBUG: isArray:', Array.isArray(labels));

  // if (!Array.isArray(labels)) {
  //   throw new Error('❌ labels is not an array: ' + JSON.stringify(labels));
  // }




  return Promise.all(
    labels.map(async (label) => {
      const descriptions = [];
      for (let i = 1; i <= 2; i++) {
        try {
          const img = await faceapi.fetchImage(`/labeled_faces/${label}/${i}.jpg`);
          const detection = await faceapi
            .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceDescriptor();

          if (!detection) {
            console.warn(`❗ No face in ${label}/${i}.jpg`);
            continue;
          }

          descriptions.push(detection.descriptor);
        } catch (err) {
          console.error(`❌ Error loading ${label}/${i}.jpg`, err);
        }
      }

      return new faceapi.LabeledFaceDescriptors(label, descriptions);
    })
  );
}

// 🧾 Save new person
document.getElementById('addPersonForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = document.getElementById('personName').value.trim();
  const image = document.getElementById('personImage').files[0];

  if (!name || !image) {
    alert('Name and image are required.');
    return;
  }

  const formData = new FormData();
  formData.append('name', name);
  formData.append('image', image);

  try {
    const response = await fetch('http://localhost:5000/api/add-person', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();
    alert(result.message);

    // Optionally reload the page or reload face matcher here
  } catch (err) {
    console.error('Error uploading image:', err);
    alert('Error uploading image');
  }
});

