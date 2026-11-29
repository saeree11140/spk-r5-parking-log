// The release number lives in package.json; `pnpm release` keeps the root,
// backend and frontend copies equal. A named import keeps the rest of
// package.json out of the bundle.
export { version as APP_RELEASE } from "../../package.json";
