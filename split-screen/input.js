// @ts-check
const urlInput = /** @type {HTMLInputElement} */ (document.getElementById("urlInput"));
const urlForm = /** @type {HTMLDivElement} */ (document.getElementById("urlForm"));

urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();

    const url = urlInput.value.trim();
    if (!url) return;

    slides.src = url;
    slides.style.display = "block";
    urlForm.style.display = "none";
  }
});
