# Supabase development setup

Apply the migration in `supabase/migrations` to a fresh Fixora development project. It creates the bookings table and private `booking-photos` bucket.

Create a customer and a worker in Supabase Auth. Assign the approved worker a `fixora_trade` value in Auth **app metadata** through a trusted admin operation. Supported values are `electrician`, `ac`, `plumber`, and `carpenter`. Refresh the worker's session after changing this value.

The app integration should create a draft booking, upload its JPEG previews to `<booking UUID>/1.jpg` through `3.jpg`, then publish the booking by calling `advance_booking` with `expected_status: 'draft'`. A matching worker can claim it by passing `'requested'` and advance each subsequent step by passing the current status. For photo previews, use authenticated downloads or short-lived signed URLs.

Verify with separate customer, matching worker, and unrelated accounts. Check that a matching worker can see the requested booking, only one worker can claim it, and photos are readable only by the customer and the assigned worker. The local demo currently uses browser storage.

## App sign-in

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the ignored `.env.local` file, set `NEXT_PUBLIC_FIXORA_CLOUD_AUTH=true` to enable cloud login, then restart Fixora. Enable Email and new-user signup in Supabase Auth. Customers register with a name, email, password, and unique Pakistani mobile number. Supabase confirms the email only. Apply the profile phone migration before enabling this signup form. Add the app login URL (for example http://127.0.0.1:3100/login for local testing) to the Supabase redirect allowlist. Workers choose Create as a worker, select a trade, and confirm their email. Review their requested_trade user metadata in Authentication → Users, then set the approved fixora_trade in trusted app metadata. The worker should sign out and sign back in after approval. Use a separate account for each role and assign the worker its approved trade. Leave cloud mode disabled to present with the built-in demo accounts and no SMS provider. The trusted worker trade determines the worker dashboard. Accounts without an approved trade reach the customer dashboard. With no cloud configuration, Fixora uses its phone-number demo accounts.
