import { readFile } from 'node:fs/promises'

import { pool } from './pool.js'

const queryDirectory = new URL('../sql/', import.meta.url)
const queryCache = new Map()
const validName = /^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/

async function getQuery(name) {
  if (!validName.test(name)) {
    throw new Error(`Invalid SQL query name: ${name}`)
  }

  if (!queryCache.has(name)) {
    const file = new URL(`${name}.sql`, queryDirectory)
    queryCache.set(name, readFile(file, 'utf8'))
  }

  return queryCache.get(name)
}

export const box = {
  async run(name, values = [], executor = pool) {
    const sql = await getQuery(name)
    return executor.query(sql, values)
  },
}
