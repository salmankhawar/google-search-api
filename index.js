const express = require('express')
const cors = require('cors')
const { MongoClient} = require('mongodb')
require('dotenv').config()
const client = new MongoClient(
process.env.MONGODB_URL)
const db = client.db('google-search')
const Results = db.collection('Results')
const app = express()
app.use(cors())

// Make sure the demo has data and a text index to search
let ready = null
function prepare() {
  if (!ready) {
    ready = (async () => {
      await client.connect()
      // Add any starter results that are missing (matched by URL)
      for (const doc of require('./seed')) {
        await Results.updateOne({ url: doc.url }, { $setOnInsert: doc }, { upsert: true })
      }
      // A collection can only have one text index, so replace any older one
      for (const index of await Results.indexes()) {
        if (index.key && index.key._fts && index.name !== 'search_text') {
          await Results.dropIndex(index.name)
        }
      }
      await Results.createIndex(
        { title: 'text', description: 'text', url: 'text' },
        { name: 'search_text' }
      )
    })().catch((err) => {
      ready = null
      throw err
    })
  }
  return ready
}
prepare().catch((err) => console.log('Setup failed:', err.message))



app.get('/results', async (req, res) => {
  try {
    await prepare()
    if (!req.query.search) return res.send([])
    let searchResults = await Results.find(
      { $text: { $search: req.query.search } },
      { projection: { score: { $meta: 'textScore' } } }
    )
      .sort({ score: { $meta: 'textScore' } })
      .toArray()
    res.send(searchResults)
  } catch (err) {
    res.status(500).send({ message: 'Search is unavailable right now' })
  }
})


app.get('/', (req, res) => {
    res.send('Welcome to Google Search')
})


const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`)
})