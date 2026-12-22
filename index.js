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
      if ((await Results.countDocuments()) === 0) {
        await Results.insertMany(require('./seed'))
      }
      try {
        await Results.createIndex({ title: 'text', description: 'text', url: 'text' })
      } catch (err) {
        // A text index already exists on this collection; keep using it
      }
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