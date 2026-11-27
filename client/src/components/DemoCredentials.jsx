const accounts = [
  ['User 1', 'user.01@gmail.com', 'Demouser.01'],
  ['User 2', 'user.02@gmail.com', 'Demouser.02'],
  ['Admin', 'admin.01@gmail.com', 'Demoadmin.01'],
]

export default function DemoCredentials() {
  return (
    <section className="demo-credentials" aria-label="Demo accounts">
      <h2>Demo accounts</h2>
      <table>
        <thead>
          <tr><th scope="col">Role</th><th scope="col">Email</th><th scope="col">Password</th></tr>
        </thead>
        <tbody>
          {accounts.map(([role, email, password]) => (
            <tr key={email}>
              <th scope="row">{role}</th>
              <td>{email}</td>
              <td>{password}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
