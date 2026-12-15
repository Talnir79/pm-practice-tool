export { auth as proxy } from "@/auth";

export const config = {
  // Everything except the sign-in flow itself and static files.
  matcher: ["/((?!api/auth|signin|_next/static|_next/image|favicon.ico).*)"],
};
