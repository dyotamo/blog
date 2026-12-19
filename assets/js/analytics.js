document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) {
    return;
  }

  const link = event.target.closest("a[href]");
  if (!link || typeof window.umami?.track !== "function") {
    return;
  }

  let destination;
  try {
    destination = new URL(link.href, window.location.href);
  } catch {
    return;
  }

  const pagePath = window.location.pathname;
  const properties = { page_path: pagePath };
  let eventName;

  if (link.closest(".about-contact")) {
    eventName = "contact_button_clicked";
    properties.link_domain = destination.hostname;
  } else if (destination.pathname.toLowerCase().endsWith(".pdf")) {
    eventName = "download_pdf";
    properties.document = destination.pathname.split("/").pop();
  } else if (destination.origin !== window.location.origin) {
    eventName = "external_link_clicked";
    properties.link_domain = destination.hostname;
  }

  if (eventName) {
    try {
      window.umami.track(eventName, properties);
    } catch {
      return;
    }
  }
});
