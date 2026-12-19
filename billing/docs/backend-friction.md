# Backend friction

What the Docker test backend (billing module 2.5.0) did that the module had to work around or leave to a later version. The first lines are from the spec's own trials; the later ones were found while building.

- The backend accepts a payment above the balance, of 0, and below 0; a bill with no line, no visit, a quantity of 0 and a price below 0. The module refuses all of these itself.
- A bill paid in part and waived for the rest stays POSTED; a bill wholly waived stays PENDING. The status is the module's own.
- Payment mode attribute types (a reference for mobile money) cannot be made through REST; a payment's time cannot be given.
- `discounts` in a custom representation expands only as `discounts:default`, not with named fields.
- A bill with no cash point fails with HTTP 500, not a validation message.
- The bill's patient comes as "<identifier> - <name>" in one `display` text, which the module splits.
- **`lineItemOrder` is renumbered at random when a bill is made with several lines.** The same three lines sent in order 0, 1, 2 came back in a different order in each of four bills. Lines added later, one at a time, by updating the bill (`POST /billing/bill/<uuid>` with the existing lines by uuid and the new one) keep their order. The module makes the bill with its first line and adds the others one by one, at the cost of several calls and of a bill with fewer lines if one fails.
- **Amounts must be JSON numbers.** A payment's `amount` sent as text answers HTTP 400 ("String cannot be cast to Double"); the discount accepted text, but the module sends a number for both.
- **Making a billable service with prices in one call fails** (HTTP 500, "servicePrices ... c is null"), and making one with none saves it and then answers HTTP 500 while converting the answer. Prices are set by a second call updating the service. The set-up script makes the service, finds it again by name, then sets its prices.
- Deleting a service takes `?purge=true`; there is no other way to remove one made by mistake.
- The module reads a visit's payer from `visit:(attributes:(...))` on each bill, so a page of 100 bills carries every bill's visit attributes.
