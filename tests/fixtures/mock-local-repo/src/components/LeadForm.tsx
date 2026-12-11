import React from 'react';

export function LeadForm() {
  return (
    <section className="lead-capture">
      <form action="/contact" method="post">
        <input type="text" name="full_name" placeholder="Full Name" required />
        <input type="email" name="work_email" placeholder="Work Email" required />
        <input type="tel" name="phone" placeholder="Phone Number" required />
        <input type="text" name="company" placeholder="Company Name" required />
        <button type="submit">Submit</button>
      </form>
    </section>
  );
}
