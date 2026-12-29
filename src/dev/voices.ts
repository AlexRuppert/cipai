import { mount } from 'svelte'
import '../app.css'
import Voices from './Voices.svelte'

mount(Voices, { target: document.getElementById('app')! })
