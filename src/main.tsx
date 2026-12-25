import { CloudGate } from "./cloud/Account";
import { Tooltips } from "./Dialogs";
import React from "react";
import { createRoot } from "react-dom/client";
import { start } from "./store";
import App from "./App";
import "./studio.css";
createRoot(document.getElementById("root")!).render(
  <>
    <CloudGate>
      <App />
    </CloudGate>
    <Tooltips />
    <div className="credit">
      <span aria-hidden="true">&lt;/&gt;</span>{" "}
      <span>
        Designed <i>&amp;</i> Developed by:
      </span>{" "}
      <b>Salman</b>
      <i className="caret" aria-hidden="true" />
    </div>
  </>,
);

import "./workspace.css";

import "@fontsource-variable/manrope/index.css";
import "./finish.css";

import "./cloud/cloud.css";
