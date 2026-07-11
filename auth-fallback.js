(function () {
  function one(selector) {
    return document.querySelector(selector);
  }

  function all(selector) {
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }

  function showMessage(message) {
    var box = one("#toast");
    if (!box) {
      window.alert(message);
      return;
    }
    box.textContent = message;
    box.classList.add("show");
    setTimeout(function () {
      box.classList.remove("show");
    }, 4200);
  }

  function bindTabs() {
    all("[data-auth-tab]").forEach(function (button) {
      button.addEventListener("click", function () {
        all("[data-auth-tab]").forEach(function (item) {
          item.classList.remove("active");
        });
        button.classList.add("active");
        var login = one("#loginForm");
        var register = one("#registerForm");
        if (login) login.classList.toggle("hidden", button.dataset.authTab !== "login");
        if (register) register.classList.toggle("hidden", button.dataset.authTab !== "register");
      });
    });
  }

  function showAuthStatus() {
    var params = new URLSearchParams(window.location.search);
    var code = params.get("auth");
    if (!code) return;
    var messages = {
      "bad-login": "Wrong email or password. Please check the login details.",
      "bad-register": "Registration data is incomplete or passwords do not match.",
      "exists": "There is already an account with this email.",
    };
    var alertBox = one("#authAlert");
    if (alertBox) {
      alertBox.textContent = messages[code] || "Authentication problem.";
      alertBox.classList.remove("hidden");
    } else {
      showMessage(messages[code] || "Authentication problem.");
    }
  }

  bindTabs();
  showAuthStatus();
  window.nstAuthFallbackReady = true;
}());
