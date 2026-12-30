export function buatTemplateBaru(daftarLama, isi) {
  let idTerbesar = 0
  for (const item of daftarLama) {
    if (item.id > idTerbesar) idTerbesar = item.id
  }

  return {
    id: idTerbesar + 1,
    name: isi.nama || 'Template Baru',
    description: isi.deskripsi,
    backgroundUrl: `/template/${isi.namaGambar}`,
    slot: isi.slots.length,
    status: 'Aktif',
    slotsConfig: isi.slots.map((s, idx) => ({
      slotIndex: idx + 1,
      shape: s.bentuk === 'bulat' ? 'circle' : 'rect',
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
    })),
  }
}

export function unduhJson(data, namaFile) {
  const dataStr =
    'data:text/json;charset=utf-8,' +
    encodeURIComponent(JSON.stringify(data, null, 2))

  const link = document.createElement('a')
  link.setAttribute('href', dataStr)
  link.setAttribute('download', namaFile)
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export async function simpanKeProyek(
  folderProyek,
  fileGambar,
  isi,
) {
  const folderPublic =
    await folderProyek.getDirectoryHandle('public')
  const folderData =
    await folderPublic.getDirectoryHandle('DataSource')
  const fileJson = await folderData.getFileHandle(
    'template-photo.json',
  )
  const folderTemplate =
    await folderPublic.getDirectoryHandle('template', {
      create: true,
    })

  const fileLama = await fileJson.getFile()
  const daftar = JSON.parse(await fileLama.text())

  let namaGambar = fileGambar.name
  const sudahAda = await folderTemplate
    .getFileHandle(namaGambar)
    .then(() => true)
    .catch(() => false)
  if (sudahAda) namaGambar = Date.now() + '-' + namaGambar

  const fileGambarBaru = await folderTemplate.getFileHandle(
    namaGambar,
    { create: true },
  )
  const tulisGambar = await fileGambarBaru.createWritable()
  await tulisGambar.write(fileGambar)
  await tulisGambar.close()

  const templateBaru = buatTemplateBaru(daftar, {
    ...isi,
    namaGambar: namaGambar,
  })
  daftar.push(templateBaru)
  const tulisJson = await fileJson.createWritable()
  await tulisJson.write(
    JSON.stringify(daftar, null, 2) + '\n',
  )
  await tulisJson.close()

  return templateBaru
}
