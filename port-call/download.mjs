export function saveJSON(doc, filename) {
  saveText(JSON.stringify(doc, null, 2) + '\n', filename, 'application/json');
}

export function saveText(text, filename, type) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(new Blob([text], {type}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
