import axios from 'axios'
import { API_BASE } from '../services/apiBase'

export const api = axios.create({
  baseURL: API_BASE,
})
