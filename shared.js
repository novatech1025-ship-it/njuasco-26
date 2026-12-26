// NJUASCO Shared Navigation - loaded on every page
window.NJUASCO_CURRENT_PAGE = window.NJUASCO_CURRENT_PAGE || "home";

function pageSectionForPath(path) {
  return (window.NJUASCO_PAGE_SECTIONS || []).find((section) =>
    section.paths.includes(path),
  );
}

async function checkPageAvailability(info = DB.getInfo()) {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  const params = new URLSearchParams(window.location.search);
  const comingSoonPage = currentPage === "coming-soon.html";
  const section = comingSoonPage
    ? (window.NJUASCO_PAGE_SECTIONS || []).find(
        (item) => item.id === params.get("page"),
      ) || null
    : pageSectionForPath(currentPage);
  if (!section && !comingSoonPage) return;
  const legacyPortalPage =
    section?.id === "portals" && info.portalComingSoon === true;
  const comingSoon =
    !!section &&
    (info.pageManagement?.[section.id]?.comingSoon === true ||
      legacyPortalPage);

  if (comingSoonPage) {
    if (section && !comingSoon) {
      const returnTo = params.get("returnTo");
      redirectForPageAvailability(
        section.paths.includes(returnTo) ? returnTo : section.paths[0],
      );
    } else if (!section && info.portalComingSoon !== true) {
      redirectForPageAvailability("portal-hub.html");
    }
    return;
  }

  if (!comingSoon) return;
  redirectForPageAvailability(
    `coming-soon.html?page=${encodeURIComponent(section.id)}&returnTo=${encodeURIComponent(currentPage)}`,
  );
}

function redirectForPageAvailability(destination) {
  if (window.__njuascoPageRedirecting) return;
  window.__njuascoPageRedirecting = true;
  window.location.replace(destination);
}

let pendingPageAvailabilityInfo;
let hasPendingPageAvailabilityInfo = false;

function refreshPageAvailability(info) {
  if (info !== undefined) {
    pendingPageAvailabilityInfo = info;
    hasPendingPageAvailabilityInfo = true;
  }
  if (window.__njuascoPageAvailabilityCheck) return;

  const nextInfo = hasPendingPageAvailabilityInfo
    ? pendingPageAvailabilityInfo
    : DB.getInfo();
  hasPendingPageAvailabilityInfo = false;
  pendingPageAvailabilityInfo = undefined;

  window.__njuascoPageAvailabilityCheck = checkPageAvailability(nextInfo)
    .catch((error) => {
      console.error("Unable to check page availability", error);
    })
    .finally(() => {
      window.__njuascoPageAvailabilityCheck = null;
      if (hasPendingPageAvailabilityInfo) refreshPageAvailability();
    });
}

document.addEventListener("DOMContentLoaded", () => {
  DB?.syncPageAnnouncements?.().then((items) => {
    if (items) window.dispatchEvent(new Event("nj-notifications-updated"));
  });
  DB?.subscribePageAnnouncements?.();
  if (DB?.syncRemoteInfo) {
    DB.syncRemoteInfo().then((info) => refreshPageAvailability(info || DB.getInfo()));
  } else {
    refreshPageAvailability();
  }
  if (DB?.subscribeRemoteInfo) {
    DB.subscribeRemoteInfo(refreshPageAvailability);
  }
});

window.addEventListener("storage", (event) => {
  if (event.key !== "nj_info") return;
  try {
    refreshPageAvailability(JSON.parse(event.newValue || "{}"));
  } catch (error) {
    console.error("Unable to read updated page availability", error);
  }
});

function go(pg) {
  const map = {
    home: "index.html",
    about: "about.html",
    academics: "academics.html",
    admissions: "admissions.html",
    apply: "apply.html",
    "admission-status": "admission-status.html",
    news: "news.html",
    gallery: "gallery.html",
    "njosa-gallery": "njosa-gallery.html",
    documents: "documents.html",
    facilities: "facilities.html",
    clubs: "clubs.html",
    contact: "contact.html",
    donate: "donate.html",
    "portal-hub": "portal-hub.html",
    "student-portal": "student-portal.html",
    "teacher-portal": "teacher-portal.html",
    "parent-portal": "parent-portal.html",
    "alumni-portal": "alumni-portal.html",
    njosa: "njosa.html",
    "njosa-registration": "njosa-registration.html",
    "njosa-networking": "njosa-networking.html",
    "njosa-careers": "njosa-careers.html",
    "njosa-events": "njosa-events.html",
    shop: "shop.html",
    cart: "cart.html",
    checkout: "checkout.html",
    "sub-admin": "staff-workspace-71e4c9a2b5d8.html",
    staff: "staff.html",
  };
  const url = map[pg];
  if (url) window.location.href = url;
}

// Cart badge update
function updateCartBadge() {
  try {
    const cart = JSON.parse(localStorage.getItem("nj_cart") || "[]");
    const total = cart.reduce((s, i) => s + (i.qty || 1), 0);
    document.querySelectorAll(".cart-badge").forEach((el) => {
      el.textContent = total;
      el.style.display = total > 0 ? "flex" : "none";
    });
  } catch (e) {}
}

document.addEventListener("DOMContentLoaded", updateCartBadge);
