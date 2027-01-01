// Small pictures for the weapons and Autopilot, used on the car screen and the phones.
const P = {
  bolt: '<path d="M13.5 2 5 13.5h5.6L9 22l9.5-12.5h-5.9z"/>',
  slick: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M4 10.5 7.4 9.6 6.5 6.2M20 13.5l-3.4.9.9 3.4M20 10.5l-3.4-.9.9-3.4M4 13.5l3.4.9-.9 3.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  horn: '<path d="M3 9.5v5h3l2 5h3l-1.7-5H12l7 3.5V6l-7 3.5zM21 9.5v5"/><path d="M21.5 9v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  sentry: '<path fill-rule="evenodd" d="M12 2 4 5v6.5c0 5 3.4 8.7 8 10.5 4.6-1.8 8-5.5 8-10.5V5zm0 6.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6"/>',
  charge: '<path d="m12 2.5 8 8-2.6 2.6L12 7.7l-5.4 5.4L4 10.5zM12 11l8 8-2.6 2.6-5.4-5.4-5.4 5.4L4 19z"/>',
  fly: '<path d="M12 1.5 15 8l7 3.4v2.4L15 13l-.7 3.2 2.2 1.6v1.7L12 18.4l-4.5 1.1v-1.7l2.2-1.6L9 13l-7 .8v-2.4L9 8z"/><path d="M9.5 20v2.5M12 20v3M14.5 20v2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  auto: '<g fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M3.5 11h17M12 13v8"/></g><circle cx="12" cy="12" r="3"/>',
};
export const icon = k => { const d = document.createElement('div'); d.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${P[k]}</svg>`; return d.firstChild; };
