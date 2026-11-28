# Apotek Ronggolawe v2
1. Unggah seluruh isi folder ini ke root repo GitHub (hapus file versi lama).
2. Netlify > Environment variables:
   - ADMIN_NAME (wajib, nama admin)
   - ADMIN_WA (wajib, nomor rahasia khusus login admin, bukan nomor toko)
   - AUTH_SECRET (wajib, teks acak minimal 32 karakter)
3. Deploy ulang, lalu cek /api/ping.
