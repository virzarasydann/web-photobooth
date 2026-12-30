import { fetchPackages } from './packagesApi.js'
import { useMuatApi } from './useMuatApi.js'

export function usePaketAktif() {
  const {
    data: paket,
    loading,
    error,
    muat,
  } = useMuatApi(async () => {
    const hasil = await fetchPackages()
    return [...(hasil?.data ?? [])].sort(
      (a, b) => a.harga - b.harga,
    )
  }, 'Data paket gagal dimuat. Periksa koneksi lalu coba lagi.')

  return { paket, loading, error, muat }
}
