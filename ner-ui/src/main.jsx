// ner-ui/src/main.jsx
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import Result from "./result.jsx";
import "./styles.css";

function Root() {
  const [hash, setHash] = useState(window.location.hash || "#/");

  useEffect(() => {
    const onHash = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (hash === "#/result") return <Result />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root")).render(<Root />);
