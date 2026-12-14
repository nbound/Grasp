# Accounts and access

| Account | Access |
| --- | --- |
| Guest | Join with a PIN and nickname, play, then review personal results and study history while the guest session is available |
| Registered student | Sign in with email and password and retain access to their own records across devices |
| Teacher | Manage owned quizzes, host sessions, review short answers and export results for their sessions |

## Guest and registered accounts

For a signed-out visitor, submitting the join form at `/join` creates an anonymous Supabase session. A visitor already signed in keeps their current account. Clearing browser storage or signing out can lose access to an unlinked guest identity.

Use `/signup` to register and confirm the email address through the link sent by Supabase. Sign in at `/login`. **Forgot Password?** starts recovery at `/auth/recovery`, and the email link opens `/auth/reset` to set a new password.

## Keep guest history

While still signed in as a guest, select **Keep Guest History** (`/account/link`), enter an email address, follow the confirmation link, and set a password. This keeps the same Supabase user ID, player records and study history. A separate account has its own history.

## Teacher enrollment

1. Set `TEACHER_SIGNUP_CODE` in the server environment and give the invitation privately to the teacher.
2. Have the teacher register, confirm the email address and sign in.
3. Open `/teacher-enrollment`, enter the invitation and continue to the teacher workspace.

An empty invitation disables new enrollment. Enrolled teachers can still sign in. The server verifies email confirmation and the invitation, then sets trusted Auth application metadata. A database trigger provisions the teacher profile. The browser uses that profile to open teacher pages, and the server and database enforce ownership on requests.
