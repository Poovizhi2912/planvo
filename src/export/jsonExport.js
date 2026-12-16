export function exportSceneJson(doc) {
    return JSON.stringify(doc, null, 2);
}
export function downloadJson(doc, filename = 'scene.json') {
    const blob = new Blob([exportSceneJson(doc)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
export function parseSceneJson(text) {
    return JSON.parse(text);
}
