// Load community features independently of the game and local score display.
function loadBroker(connect) {
  if (window.mqtt) {
    connect();
    return;
  }
  const script = document.createElement("script");
  script.src = "https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js";
  script.async = true;
  script.onload = script.onerror = connect;
  document.head.append(script);
}
