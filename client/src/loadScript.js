// Load a third-party script (Google / Apple sign-in) once.
const cache = {};

export function loadScript(src) {
  cache[src] ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => {
      delete cache[src];
      reject(new Error("Could not load sign-in. Check your connection."));
    };
    document.head.appendChild(s);
  });
  return cache[src];
}
