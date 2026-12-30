import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AuthContext from "../context/AuthContext";

/** Shows the current path and query, so tests can assert where a page navigated to. */
function LocationProbe() {
  const { pathname, search } = useLocation();
  return (
    <div data-testid="location" data-search={search}>
      {pathname}
    </div>
  );
}

/**
 * Renders `ui` inside the app's providers and a memory router.
 * - `route`: the URL to start at; `path`: the route pattern that renders `ui` (for useParams).
 * - `auth`: an AuthContext value, for components that read it (omit to render without one).
 * - `history`: paths visited before `route` (in order), so the page can navigate back.
 * Returns RTL's result plus a `user` (user-event), `location()` (the current path) and
 * `search()` (the current query string, "" without one).
 */
export function renderWithProviders(
  ui,
  { route = "/", path = "*", auth, history = [] } = {}
) {
  const tree = (
    <MemoryRouter
      initialEntries={[...history, route]}
      initialIndex={history.length}
    >
      <Routes>
        <Route path={path} element={ui} />
        <Route path="*" element={null} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>
  );
  // env="test": no transitions or portals, and dropdowns stay visible although jsdom has no layout
  // (Mantine hides a dropdown whose field is off screen)
  const result = render(
    <MantineProvider env="test">
      <ModalsProvider>
        {auth ? (
          <AuthContext.Provider value={auth}>{tree}</AuthContext.Provider>
        ) : (
          tree
        )}
      </ModalsProvider>
    </MantineProvider>
  );
  return {
    ...result,
    user: userEvent.setup(),
    location: () => result.getByTestId("location").textContent,
    search: () => result.getByTestId("location").dataset.search,
  };
}

/** A resolved axios-like response. */
export const ok = (data) => Promise.resolve({ data });

/** A Spring page response with `content`. */
export const page = (content, extra = {}) =>
  ok({ content, totalPages: 1, totalElements: content.length, ...extra });

/**
 * Picks `option` in the Mantine Select labelled `name` (clicks the box, then the option).
 * @param {{ click: (element: Element) => Promise<void> }} user from userEvent.setup()
 * @param {string} name
 * @param {string} option
 */
export async function pickOption(user, name, option) {
  await user.click(screen.getByRole("combobox", { name }));
  await user.click(await screen.findByRole("option", { name: option }));
}
