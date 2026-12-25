export default function Loading({label='Loading Unfazed…'}) {
  return <div className="wait-toast" role="status"><span aria-hidden="true"/>{label}</div>
}
