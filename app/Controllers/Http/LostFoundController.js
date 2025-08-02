'use strict'

const LostFound = use('App/Models/LostFound')
const LostFoundNotif = use('App/Models/LostFoundNotif')
const Env = use('Env')
const webpush = require('web-push')
const Helpers = use('Helpers') 

class LostFoundController {
   async getLostFound({ request, response }) {
    try {
      const category = request.input('category', null)
      const query = LostFound.query()
      if (category && category !== 'Semua') {
        query.where('kategori', category)
      }
      const items = await query.orderBy('created_at', 'desc').fetch()
      return response.json({ success: true, data: items })
    } catch (error) {
      console.error('Error in getLostFound:', error)
      return response.status(500).json({ error: 'Server error', detail: error.message })
    }
  }

  // async postLostFound({ request, response, auth }) {
  //   try {
  //     const data = request.only([
  //       'judul', 'status', 'kategori', 'lokasi', 'waktu', 'kontak', 'deskripsi', 'gambar'
  //     ])
  //     data.created_by = 1 // atau dari auth

  //     const item = await LostFound.create(data)

  //     // Kirim web push notifikasi
  //     await this.sendLostFoundNotif({
  //       title: 'Lost & Found Baru!',
  //       body: `Judul: ${item.judul}`,
  //       url: '/lostfound'
  //     })

  //     return response.status(201).json({ success: true, message: 'Item berhasil dibuat', data: item })
  //   } catch (error) {
  //     return response.status(500).json({ error: 'Server error' })
  //   }
  // }

  async postLostFound({ request, response }) {
  const {
    judul, status, kategori, lokasi,
    waktu, kontak, deskripsi, created_by
  } = request.all()

  const image = request.file('gambar', {
    types: ['image'],
    size: '2mb',
    extnames: ['jpg', 'jpeg', 'png']
  })

  let gambarPath = null

  if (image) {
    const fileName = `${new Date().getTime()}-${image.clientName}`

    await image.move(Helpers.publicPath('img'), {
      name: fileName,
      overwrite: true
    })

    if (!image.moved()) {
      return response.status(500).json({
        success: false,
        message: 'Gagal menyimpan gambar',
        error: image.error()
      })
    }

    gambarPath = `/img/${fileName}`
  }

  const post = new LostFound()
  post.judul = judul
  post.status = status
  post.kategori = kategori
  post.lokasi = lokasi
  post.waktu = waktu
  post.kontak = kontak
  post.deskripsi = deskripsi
  post.gambar = gambarPath
  post.created_by = created_by

  await post.save()

  return response.status(201).json({
    success: true,
    message: 'Berhasil membuat postingan',
    data: post
  })
}

  async putLostFound({ params, request, response }) {
    try {
      const item = await LostFound.find(params.id);
      if (!item) {
        return response.status(404).json({ error: 'Item tidak ditemukan' });
      }

      const {
        judul, status, kategori, lokasi,
        waktu, kontak, deskripsi
      } = request.all();

      // Tangani upload gambar
      const image = request.file('gambar', {
        types: ['image'],
        size: '2mb',
        extnames: ['jpg', 'jpeg', 'png']
      });

      let gambarPath = null;

      if (image) {
        const fileName = `${new Date().getTime()}-${image.clientName}`;
        await image.move(Helpers.publicPath('img'), {
          name: fileName,
          overwrite: true
        });

        if (!image.moved()) {
          return response.status(500).json({
            success: false,
            message: 'Gagal menyimpan gambar',
            error: image.error()
          });
        }

        gambarPath = `/img/${fileName}`;
      }

      // Update field-field
      item.judul = judul;
      item.status = status;
      item.kategori = kategori;
      item.lokasi = lokasi;
      item.waktu = waktu;
      item.kontak = kontak;
      item.deskripsi = deskripsi;

      if (gambarPath) {
        item.gambar = gambarPath;
      }

      await item.save();

      return response.json({
        success: true,
        message: 'Item berhasil diperbarui',
        data: item
      });

    } catch (error) {
      console.error("Update error:", error);
      return response.status(500).json({ error: 'Server error', detail: error.message });
    }
  }

 async deleteLostFound({ params, response }) {
    try {
      const item = await LostFound.find(params.id)
      if (!item) {
        return response.status(404).json({ error: 'Item tidak ditemukan' })
      }
      await item.delete()
      return response.json({ success: true, message: 'Item berhasil dihapus' })
    } catch (error) {
      return response.status(500).json({ error: 'Server error' })
    }
  }

  // Endpoint untuk menyimpan subscription dari client
  async saveSubscription({ request, response }) {
    try {
      const subscription = request.input('subscription')
      await LostFoundNotif.create({ subscription: JSON.stringify(subscription) })
      return response.json({ success: true })
    } catch (error) {
      return response.status(500).json({ error: 'Gagal menyimpan subscription' })
    }
  }

  // Helper untuk mengirim web push ke semua subscriber
  async sendLostFoundNotif(payloadObj) {
    // Set VAPID details
    webpush.setVapidDetails(
      'mailto:youremail@example.com',
      Env.get('VAPID_PUBLIC_KEY'),
      Env.get('VAPID_PRIVATE_KEY')
    )

    const subscriptions = await LostFoundNotif.all()
    const payload = JSON.stringify(payloadObj)

    for (let sub of subscriptions.rows) {
      try {
        await webpush.sendNotification(JSON.parse(sub.subscription), payload)
      } catch (err) {
        // Optional: handle error, misal hapus subscription yang sudah tidak valid
      }
    }
  }

  // perubahan baru LostFoundController.js
async getAllKategori({ response }) {
  try {
    const Database = use('Database')
    const kategoriList = await Database
      .from('lost_found')
      .distinct('kategori')
      .pluck('kategori')

    return response.json({ success: true, data: kategoriList })
  } catch (error) {
    return response.status(500).json({ error: 'Server error' })
  }
}

// async show({ params, response }) {
//   const lostItem = await LostFound.find(params.id);

//   if (!lostItem) {
//     return response.status(404).json({ message: "Data tidak ditemukan" });
//   }

//   return response.json(lostItem);
// }

// async getLostFoundById({ params, response }) {
//   const item = await LostFound.find(params.id);
//   if (!item) {
//     return response.status(404).json({ message: "Data tidak ditemukan" });
//   }
//   return response.ok({ data: item });
// }
async getLostFoundById({ params, response }) {
  const item = await LostFound
    .query()
    .where('id', params.id)
    .with('user') // optional jika kamu mau tampilkan nama user
    .first();

  if (!item) {
    return response.status(404).json({ message: "Data tidak ditemukan" });
  }

  return response.ok({ data: item });
}



}

module.exports = LostFoundController