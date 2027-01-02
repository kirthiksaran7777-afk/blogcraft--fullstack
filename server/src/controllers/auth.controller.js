const {
  registerUser,
  authenticateUser,
  signAuthToken,
  getCookieOptions,
} = require("../services/auth.service");

function createAuthController(env) {
  async function register(req, res) {
    const { name, email, password } = req.validated.body;
    const user = await registerUser({ name, email, password });
    const token = signAuthToken(user, env);
    res.cookie(env.COOKIE_NAME, token, getCookieOptions(env));
    return res.status(201).json({ user });
  }

  async function login(req, res) {
    const { email, password } = req.validated.body;
    const user = await authenticateUser({ email, password });
    const token = signAuthToken(user, env);
    res.cookie(env.COOKIE_NAME, token, getCookieOptions(env));
    return res.status(200).json({ user });
  }

  function logout(_req, res) {
    res.clearCookie(env.COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
    });
    return res.status(200).json({ ok: true });
  }

  function me(req, res) {
    return res.status(200).json({ user: req.user });
  }

  return { register, login, logout, me };
}

module.exports = { createAuthController };
