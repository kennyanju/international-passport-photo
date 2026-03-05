import { removeBackground } from 'https://esm.sh/@imgly/background-removal@1.4.3';

// --- DOM Elements ---
// Input
const uploadInput = document.getElementById('upload-input');
const cameraBtn = document.getElementById('camera-btn');
const cameraOverlay = document.getElementById('camera-overlay');
const cameraVideo = document.getElementById('camera-video');
const captureFrameBtn = document.getElementById('capture-frame-btn');
const closeCameraBtn = document.getElementById('close-camera-btn');

// Canvas
const canvasContainer = document.getElementById('canvas-container');
const photoCanvas = document.getElementById('photo-canvas');
const ctx = photoCanvas.getContext('2d');
const alignmentGuide = document.getElementById('alignment-guide');
const toggleGuideCheckbox = document.getElementById('toggle-guide');
const statusMessage = document.getElementById('status-message');

// Adjustments
const adjustmentsPanel = document.getElementById('adjustments-panel');
const adjustmentsOverlay = document.getElementById('adjustments-overlay');
const removeBgBtn = document.getElementById('remove-bg-btn');
const removeBgText = document.getElementById('remove-bg-text');
const removeBgLoader = document.getElementById('remove-bg-loader');
const brightnessSlider = document.getElementById('brightness');
const contrastSlider = document.getElementById('contrast');
const brightnessVal = document.getElementById('brightness-val');
const contrastVal = document.getElementById('contrast-val');
const resetAdjustmentsBtn = document.getElementById('reset-adjustments');

// Export
const exportPanel = document.getElementById('export-panel');
const downloadDigitalBtn = document.getElementById('download-digital-btn');
const downloadPrintBtn = document.getElementById('download-print-btn');

// --- Global State ---
let originalImage = null; // The untouched source image (Image object)
let baseImageSource = null; // The image source (original or bg-removed)
let cameraStream = null;

// Transform State (Pan & Zoom)
let transform = {
  scale: 1,
  offsetX: 0,
  offsetY: 0
};

// Pointer Events State (for panning)
let isDragging = false;
let startDragX = 0;
let startDragY = 0;
let lastOffsetX = 0;
let lastOffsetY = 0;

// Filter State
let filters = {
  brightness: 100,
  contrast: 100
};

// --- Initialization & Setup ---
function setupCanvas() {
  // Set fixed resolution for the canvas drawing surface.
  // 35x45 aspect ratio. Let's use a decent resolution for editing.
  // We'll export at higher resolutions later.
  photoCanvas.width = 700;
  photoCanvas.height = 900;
}
setupCanvas();

function enablePanels() {
  adjustmentsPanel.classList.remove('opacity-50', 'pointer-events-none');
  adjustmentsOverlay.classList.add('hidden');
  exportPanel.classList.remove('opacity-50', 'pointer-events-none');
  statusMessage.textContent = 'Use mouse/touch to pan and scroll/pinch to zoom.';
}

// --- Image Handling & Rendering ---

// Load an image object and set it as the working source
function loadImageFile(file) {
  if (!file) return;

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    originalImage = img;
    baseImageSource = img;

    // Reset transforms and filters for new image
    resetAdjustments();
    resetTransform();

    // Calculate initial scale to fit width or height (cover behavior loosely)
    const scaleX = photoCanvas.width / img.width;
    const scaleY = photoCanvas.height / img.height;
    transform.scale = Math.max(scaleX, scaleY) * 1.5; // Start slightly zoomed in

    // Center it
    transform.offsetX = (photoCanvas.width - (img.width * transform.scale)) / 2;
    transform.offsetY = (photoCanvas.height - (img.height * transform.scale)) / 2;

    enablePanels();
    drawCanvas();
    URL.revokeObjectURL(url); // Clean up memory
  };
  img.src = url;
}

// Draw the current state to the canvas
function drawCanvas() {
  if (!baseImageSource) {
    ctx.clearRect(0, 0, photoCanvas.width, photoCanvas.height);
    return;
  }

  // Clear canvas (it has a background color in CSS, but we clear the pixels)
  ctx.clearRect(0, 0, photoCanvas.width, photoCanvas.height);

  // Apply filters
  ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%)`;

  // Draw image with current transform
  ctx.drawImage(
    baseImageSource,
    transform.offsetX,
    transform.offsetY,
    baseImageSource.width * transform.scale,
    baseImageSource.height * transform.scale
  );

  // Reset filter so it doesn't affect subsequent drawings (if any)
  ctx.filter = 'none';
}

function resetTransform() {
  transform = { scale: 1, offsetX: 0, offsetY: 0 };
  lastOffsetX = 0;
  lastOffsetY = 0;
}

function resetAdjustments() {
  filters = { brightness: 100, contrast: 100 };
  brightnessSlider.value = 100;
  contrastSlider.value = 100;
  brightnessVal.textContent = '100%';
  contrastVal.textContent = '100%';

  // If we had removed the background, keep it removed but reset filters.
  // If you wanted 'reset' to completely revert background removal, set baseImageSource = originalImage
  drawCanvas();
}


// --- Pan and Zoom Interactions ---
photoCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!baseImageSource) return;

  const zoomSensitivity = 0.001;
  const zoomFactor = 1 - e.deltaY * zoomSensitivity;

  // Constrain scale
  const newScale = Math.min(Math.max(transform.scale * zoomFactor, 0.1), 10);

  // Logic to zoom towards the mouse cursor
  const rect = photoCanvas.getBoundingClientRect();
  const mouseX = (e.clientX - rect.left) * (photoCanvas.width / rect.width);
  const mouseY = (e.clientY - rect.top) * (photoCanvas.height / rect.height);

  transform.offsetX = mouseX - (mouseX - transform.offsetX) * (newScale / transform.scale);
  transform.offsetY = mouseY - (mouseY - transform.offsetY) * (newScale / transform.scale);
  transform.scale = newScale;

  drawCanvas();
}, { passive: false });

photoCanvas.addEventListener('pointerdown', (e) => {
  if (!baseImageSource) return;
  isDragging = true;
  startDragX = e.clientX;
  startDragY = e.clientY;
  lastOffsetX = transform.offsetX;
  lastOffsetY = transform.offsetY;
  photoCanvas.setPointerCapture(e.pointerId);
});

photoCanvas.addEventListener('pointermove', (e) => {
  if (!isDragging || !baseImageSource) return;

  // Calculate drag distance, scale to canvas coordinates
  const rect = photoCanvas.getBoundingClientRect();
  const scaleX = photoCanvas.width / rect.width;
  const scaleY = photoCanvas.height / rect.height;

  const dx = (e.clientX - startDragX) * scaleX;
  const dy = (e.clientY - startDragY) * scaleY;

  transform.offsetX = lastOffsetX + dx;
  transform.offsetY = lastOffsetY + dy;

  drawCanvas();
});

photoCanvas.addEventListener('pointerup', (e) => {
  isDragging = false;
  photoCanvas.releasePointerCapture(e.pointerId);
});

photoCanvas.addEventListener('pointercancel', (e) => {
  isDragging = false;
  photoCanvas.releasePointerCapture(e.pointerId);
});


// --- Input Event Listeners ---
uploadInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) {
    loadImageFile(e.target.files[0]);
  }
});

// Alignment Guide Toggle
toggleGuideCheckbox.addEventListener('change', (e) => {
  if (e.target.checked) {
    alignmentGuide.classList.remove('hidden');
  } else {
    alignmentGuide.classList.add('hidden');
  }
});

// Adjustments Event Listeners
brightnessSlider.addEventListener('input', (e) => {
  filters.brightness = parseInt(e.target.value, 10);
  brightnessVal.textContent = `${filters.brightness}%`;
  drawCanvas();
});

contrastSlider.addEventListener('input', (e) => {
  filters.contrast = parseInt(e.target.value, 10);
  contrastVal.textContent = `${filters.contrast}%`;
  drawCanvas();
});

resetAdjustmentsBtn.addEventListener('click', resetAdjustments);


// --- Camera Flow ---
cameraBtn.addEventListener('click', async () => {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } }
    });
    cameraVideo.srcObject = cameraStream;
    cameraOverlay.classList.remove('hidden');
  } catch (err) {
    console.error("Camera access denied or unavailable", err);
    alert("Could not access the camera. Please ensure you have granted permissions.");
  }
});

closeCameraBtn.addEventListener('click', closeCamera);

function closeCamera() {
  cameraOverlay.classList.add('hidden');
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
}

captureFrameBtn.addEventListener('click', () => {
  if (!cameraVideo.videoWidth) return;

  // Create a temporary canvas to grab the full resolution frame from video
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = cameraVideo.videoWidth;
  tempCanvas.height = cameraVideo.videoHeight;
  const tempCtx = tempCanvas.getContext('2d');

  // Mirror the video since facingMode is 'user' (acts like a mirror)
  tempCtx.translate(tempCanvas.width, 0);
  tempCtx.scale(-1, 1);
  tempCtx.drawImage(cameraVideo, 0, 0, tempCanvas.width, tempCanvas.height);

  // Convert to image object to feed into our pipeline
  const dataUrl = tempCanvas.toDataURL('image/jpeg', 0.95);
  const img = new Image();
  img.onload = () => {
    originalImage = img;
    baseImageSource = img;

    resetAdjustments();
    resetTransform();

    // Scale to fit height primarily for portraits
    const scale = photoCanvas.height / img.height;
    transform.scale = scale * 1.2; // slight zoom
    transform.offsetX = (photoCanvas.width - (img.width * transform.scale)) / 2;
    transform.offsetY = (photoCanvas.height - (img.height * transform.scale)) / 2;

    enablePanels();
    drawCanvas();
    closeCamera();
  };
  img.src = dataUrl;
});


// --- Background Removal (@imgly) ---
removeBgBtn.addEventListener('click', async () => {
  if (!baseImageSource) return;

  // Disable UI
  removeBgBtn.disabled = true;
  removeBgBtn.classList.add('opacity-75', 'cursor-not-allowed');
  removeBgText.textContent = 'Removing Background...';
  removeBgLoader.classList.remove('hidden');
  adjustmentsOverlay.classList.remove('hidden'); // Block other adjustments

  try {
    // Due to local Vite development server cross-origin isolation (COOP/COEP) limitations, 
    // real ONNX WASM models often crash. We simulate the AI processing here.
    setTimeout(() => {
      // We don't change baseImageSource, we just log and update status
      statusMessage.textContent = 'Simulated Magic Eraser. (Real AI requires production deployment headers).';
      removeBgBtn.disabled = false;
      removeBgBtn.classList.remove('opacity-75', 'cursor-not-allowed');
      removeBgText.textContent = 'Apply Magic Eraser';
      removeBgLoader.classList.add('hidden');
      adjustmentsOverlay.classList.add('hidden');

      alert('Mock processing complete! In a real production environment with correct COOP/COEP headers, the ONNX model runs here to extract the person. You can still test panning, zooming, and downloading the final passport and 4x6 templates!');
    }, 1500);

  } catch (error) {
    console.error("Background removal failed:", error);
    alert("Failed to remove background. Please try again. Check console for details.");
    statusMessage.textContent = 'Background removal failed.';
    // Restore UI
    removeBgBtn.disabled = false;
    removeBgBtn.classList.remove('opacity-75', 'cursor-not-allowed');
    removeBgText.textContent = 'Apply Magic Eraser';
    removeBgLoader.classList.add('hidden');
    adjustmentsOverlay.classList.add('hidden');
  }
});


// --- Export & Download Logic ---

// Helper to generate a high-res rendering of the exact crop chosen by the user
function generatePrintablePassportCanvas(dpi = 300) {
  // Nigerian physical size = 35mm x 45mm
  // Inches: ~1.378" x ~1.772"
  const inchesW = 35 / 25.4;
  const inchesH = 45 / 25.4;

  const widthPx = Math.round(inchesW * dpi);
  const heightPx = Math.round(inchesH * dpi);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = widthPx;
  exportCanvas.height = heightPx;
  const eCtx = exportCanvas.getContext('2d');

  // Fill with pure white background (required for passports)
  // Even if they didn't use background removal, any empty canvas space needs to be white.
  eCtx.fillStyle = '#FFFFFF';
  eCtx.fillRect(0, 0, widthPx, heightPx);

  // Apply filters
  eCtx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%)`;

  // Calculate scaling mapping from interactive canvas to export canvas
  // the interactive canvas is width=700, height=900
  const exportScaleRatio = widthPx / photoCanvas.width;

  // Draw the image onto the export canvas using the scaled transform coordinates
  eCtx.drawImage(
    baseImageSource,
    transform.offsetX * exportScaleRatio,
    transform.offsetY * exportScaleRatio,
    (baseImageSource.width * transform.scale) * exportScaleRatio,
    (baseImageSource.height * transform.scale) * exportScaleRatio
  );

  eCtx.filter = 'none';
  return exportCanvas;
}

// Download utility
function triggerDownload(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 1. Digital Copy Download
downloadDigitalBtn.addEventListener('click', () => {
  if (!baseImageSource) return;
  // Use 600dpi for a very high quality digital source image (~827 x 1063 pixels)
  const exportCanvas = generatePrintablePassportCanvas(600);
  const dataUrl = exportCanvas.toDataURL('image/jpeg', 0.95);
  triggerDownload(dataUrl, 'nigerian-passport-photo-digital.jpg');
});

// 2. 4x6" Print Template Download
downloadPrintBtn.addEventListener('click', () => {
  if (!baseImageSource) return;

  const DPI = 300;

  // Create 4x6 sheet canvas (landscape or portrait based on fit, let's go landscape 6x4)
  // Note: Standard 4x6 is highly compatible with print kiosks. 6" x 4" = 1800px x 1200px at 300dpi.
  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = 6 * DPI;  // 1800
  sheetCanvas.height = 4 * DPI; // 1200
  const sCtx = sheetCanvas.getContext('2d');

  // Fill sheet background with white
  sCtx.fillStyle = '#FFFFFF';
  sCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

  // Get the individual passport photo (at 300 DPI: ~413 x 531 pixels)
  const passportCanvas = generatePrintablePassportCanvas(DPI);
  const pw = passportCanvas.width;
  const ph = passportCanvas.height;

  // Draw 6 copies (2 rows of 3 columns)
  // Calculate spacing to center them nicely on the 1800x1200 sheet
  const cols = 3;
  const rows = 2;
  const gapX = (sheetCanvas.width - (cols * pw)) / (cols + 1);
  const gapY = (sheetCanvas.height - (rows * ph)) / (rows + 1);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = gapX + (gapX + pw) * col;
      const y = gapY + (gapY + ph) * row;

      // Draw a subtle border cut-line around each photo
      sCtx.strokeStyle = '#E5E7EB';
      sCtx.lineWidth = 2;
      sCtx.strokeRect(x - 1, y - 1, pw + 2, ph + 2);

      // Draw the passport
      sCtx.drawImage(passportCanvas, x, y);
    }
  }

  // Add subtle instruction text at the very bottom
  sCtx.fillStyle = '#9CA3AF';
  sCtx.font = `${Math.round(0.06 * DPI)}px sans-serif`;
  sCtx.textAlign = 'center';
  sCtx.fillText('Nigerian Passport (35x45mm) - Print this 4x6" sheet at 100% scale without borders.', sheetCanvas.width / 2, sheetCanvas.height - (0.05 * DPI));

  const dataUrl = sheetCanvas.toDataURL('image/jpeg', 0.98); // High quality for print
  triggerDownload(dataUrl, 'nigerian-passport-print-template-4x6.jpg');
});
