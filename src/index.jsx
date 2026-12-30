import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";
import { MantineProvider, v8CssVariablesResolver } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { ModalsProvider } from "@mantine/modals";
import { DatesProvider } from "@mantine/dates";
import { theme } from "./theme";
import { markChunkLoadErrors } from "./utils/chunkLoadError";

// Before the first lazy page loads, so a deploy that removed its files shows RouteError's reload prompt
markChunkLoadErrors();

const root = ReactDOM.createRoot(document.getElementById("root"));

// StrictMode runs effects twice in development to surface missing cleanups; pages that consume
// single-use tokens (TokenActionPage) post them only once
root.render(
  <StrictMode>
    <MantineProvider
      theme={theme}
      // The softer light variant (buttons, badges, alerts) from before Mantine 9
      cssVariablesResolver={v8CssVariablesResolver}
      defaultColorScheme="auto"
    >
      <Notifications />
      <ModalsProvider>
        <DatesProvider settings={{ firstDayOfWeek: 1, weekendDays: [0, 6] }}>
          <App />
        </DatesProvider>
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>
);
