import { ref } from 'vue'
import { downloadCv } from './usePortfolio'

const downloading = ref(false)

export function useCvDownload() {
  const download = async () => {
    if (downloading.value) return
    downloading.value = true
    try {
      await downloadCv()
    } catch (error) {
      console.error('CV download failed.', error)
      window.alert('The CV could not be generated right now. Please try again, or use the contact page.')
    } finally {
      downloading.value = false
    }
  }
  return { downloading, download }
}
