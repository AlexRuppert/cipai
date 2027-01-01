// all that hold a training
import './characters'
import './grammar-results'
import './listening'
import './measure-words'
import './mix-ups'
import './parts'
import './tones'
import './walking'
import { trainingSync } from './training-sync'

/** Takes over what was trained on other devices. False if the account could not be reached. */
export const syncTraining = () => trainingSync.sync()

/** Only if something waits on this device for the account. */
export const sendTraining = async () => {
  if (trainingSync.isWaiting()) await trainingSync.sync()
}
