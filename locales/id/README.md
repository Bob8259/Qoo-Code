# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Apa yang Bisa Qoo Code Lakukan Untuk ANDA?

- Menghasilkan Kode dari deskripsi bahasa alami
- Beradaptasi dengan Mode: Kode, Arsitek, Tanya, Debug, dan Mode Kustom
- Refactor & Debug kode yang ada
- Menulis & Memperbarui dokumentasi
- Menjawab Pertanyaan tentang basis kode Anda
- Mengotomatiskan tugas-tugas yang berulang
- Memanfaatkan Server MCP

## Mode

Qoo Code beradaptasi dengan cara Anda bekerja, bukan sebaliknya:

- Mode Kode: pengkodean sehari-hari, pengeditan, dan operasi file
- Mode Arsitek: merencanakan sistem, spesifikasi, dan migrasi
- Mode Tanya: jawaban cepat, penjelasan, dan dokumen
- Mode Debug: melacak masalah, menambahkan log, mengisolasi akar penyebab
- Mode Kustom: buat mode khusus untuk tim atau alur kerja Anda

Pelajari lebih lanjut: [Menggunakan Mode](https://docs.zoocode.dev/basic-usage/using-modes) • [Mode Kustom](https://docs.zoocode.dev/advanced-usage/custom-modes)

## Pengaturan & Pengembangan Lokal

1. **Clone** repo:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **Instal dependensi**:

```sh
pnpm install
```

3. **Jalankan ekstensi**:

Ada beberapa cara untuk menjalankan ekstensi Qoo Code:

### Mode Pengembangan (F5)

Untuk pengembangan aktif, gunakan debugging bawaan VSCode:

Tekan `F5` (atau buka **Run** → **Start Debugging**) di VSCode. Ini akan membuka jendela VSCode baru dengan ekstensi Qoo Code berjalan.

- Setelah build webview selesai, jalankan **Developer: Reload Webviews** untuk melihat perubahan.
- Perubahan pada ekstensi inti juga akan di-hot reload secara otomatis.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
