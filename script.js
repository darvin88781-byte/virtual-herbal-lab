// Handle file upload
function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  // Show uploaded image immediately
  const reader = new FileReader();
  reader.onload = (e) => {
    const imageUrl = e.target.result;
    displayUploadedImage(imageUrl); // Show image preview
  };
  reader.readAsDataURL(file);

  // Call backend API for identification
  identifyPlant(file);
}

async function identifyPlant(file) {
  const formData = new FormData();
  formData.append('image', file);

  try {
    const response = await fetch('/upload', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    const data = await response.json();

    // Use your function to display info; modify to accept new backend data
    displayPlantDetails({
      name: data.plantName,
      scientificName: '', // optionally extract if available
      confidence: '', // optionally fetch confidence if backend provides
      properties: [data.wikipediaDescription || 'No description available'],
      careInstructions: [], // optionally fill or leave empty
      uses: [data.wikipediaSummary || 'No summary available'],
      image: data.wikipediaImage || '/placeholder.svg',
    });

  } catch (error) {
    console.error('Error identifying plant:', error);
    alert('Failed to identify plant. Please try again.');
  }
}
