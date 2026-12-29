// Membersihkan format Markdown dari jawaban AI. Widget chat menampilkan
// teks biasa, jadi tanda seperti **tebal** atau # judul akan terlihat mentah.
// Model kadang tetap memakai Markdown walau sudah dilarang di system prompt,
// karena itu dibersihkan pasti di backend.
export function normalizeReply(text: string): string {
  return (
    text
      // **tebal** dan __tebal__ → tebal
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/__(.+?)__/g, '$1')
      // sisa ** yang tidak berpasangan
      .replace(/\*\*/g, '')
      // # Judul → Judul
      .replace(/^#{1,6}\s+/gm, '')
      // bullet "* item" atau "+ item" → "- item"
      .replace(/^(\s*)[*+]\s+/gm, '$1- ')
      // *miring* → miring (hanya kalau diapit spasi/tanda baca)
      .replace(/(^|[\s(])\*(\S[^*\n]*?)\*(?=[\s.,!?:;)]|$)/gm, '$1$2')
      // `kode` → kode
      .replace(/`([^`\n]+)`/g, '$1')
      // lebih dari satu baris kosong → satu baris kosong
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}
