import axios from 'axios'
export const base =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')
const client = axios.create({
  baseURL: base,
  withCredentials: true,
  headers: { 'X-Unfazed': '1' },
  timeout: 20000,
})
export async function api(path, data) {
  try {
    return (
      await (data === undefined ? client.get(path) : client.post(path, data))
    ).data
  } catch (e) {
    const r = e.response?.data
    if (r?.pending) return r
    throw Error(
      r?.message ||
        r?.errors?.[0]?.message ||
        (e.response
          ? 'Request failed. Check your details.'
          : 'Cannot reach Unfazed. Please retry.'),
      { cause: e },
    )
  }
}
