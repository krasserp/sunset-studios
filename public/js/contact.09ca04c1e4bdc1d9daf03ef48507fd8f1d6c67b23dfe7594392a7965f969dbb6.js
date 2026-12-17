(() => {
  const form = document.getElementById('availability-form');
  if (!form || !form.dataset.endpoint) return;
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById('form-status');
  let submitting = false;
  function trackAnalytics(payload) {
    try {
      window.dataLayer = window.dataLayer || [];
      if (window.sunsetConsent?.analytics) window.dataLayer.push(payload);
    } catch (_) { /* A tag must never interrupt the form. */ }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || !form.reportValidity()) return;
    submitting = true;
    button.disabled = true;
    status.textContent = 'Sending your enquiry…';
    let fields, timer;
    let reason = 'client';
    try {
      fields = Object.fromEntries(new FormData(form));
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      if (controller) {
        timer = setTimeout(() => {
          reason = 'timeout';
          controller.abort();
        }, 20000);
      }
      reason = 'network';
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(fields),
        signal: controller?.signal
      });
      if (!response.ok) {
        reason = 'rejected';
        throw new Error('Submission was not accepted');
      }
    } catch (error) {
      status.textContent = 'We could not confirm delivery. Please try again or email phil@sunset-studios.one.';
      submitting = false;
      button.disabled = false;
      if (error?.name === 'TimeoutError') reason = 'timeout';
      // Only fixed categories, never field values or exception text.
      trackAnalytics({ event: 'form_submission_failed', form_id: 'availability-form', reason });
      try {
        if (window.sunsetConsent?.analytics && typeof window.clarity === 'function') {
          window.clarity('event', 'form_submission_failed_' + reason);
        }
      } catch (_) { /* Clarity is optional. */ }
      return;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
    form.reset();
    status.textContent = 'Thank you — your enquiry has been sent. We’ll reply by email.';
    button.textContent = 'Enquiry sent';

    trackAnalytics({
      event: 'form_submitted',
      form_id: 'availability-form',
      project_type: fields.project_type
    });
    try {
      if (typeof window.sunsetTrackMeta === 'function') window.sunsetTrackMeta('lead');
    } catch (_) { /* Marketing scripts are optional. */ }
  });
})();
