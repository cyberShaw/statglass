import raycastConfig from "@raycast/eslint-config";

export default [...raycastConfig.flat(), { ignores: ["build-tinycast/**", "dist/**", "scripts/**", "spike/**"] }];
