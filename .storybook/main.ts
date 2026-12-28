import type { StorybookConfig } from "@storybook/react-vite";

/** The stories, played on the React renderer; the fixtures are served as a CDN's files would be. */
const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../stories/**/*.stories.tsx"],
  addons: ["@storybook/addon-vitest"],
  staticDirs: [{ from: "../fixtures", to: "/fixtures" }],
};

export default config;
