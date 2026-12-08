// Dialog result after an invite or new-password email (Invitations, Team roster, Agent logins).
// The backend returns the link itself only when the email did not go out, so it can be shared another way.
export function linkResult({ email, emailSent, link, emailError, loginError, folderError }, kind = 'Invite') {
  return {
    title: emailSent ? kind + ' email sent' : kind + ' email not sent',
    description: emailSent
      ? 'We emailed ' + email + ' a one-time link to choose their password. It expires in ' + (kind === 'Invite' ? '7 days' : '24 hours') + '.'
      : 'The email to ' + email + ' did not go out' + (emailError ? ' (' + emailError + ')' : '') + '. Share this link with them instead. It works once.',
    content: <>
      {link && <label>Link to choose a password
        <input value={link} readOnly autoComplete="off" onFocus={(event) => event.currentTarget.select()} />
      </label>}
      {loginError && <p className="error" role="alert">The link could not be created. Try again from Agent logins. {loginError}</p>}
      {folderError && <p className="error" role="alert">Drive folder setup failed. {folderError}</p>}
    </>,
  };
}
