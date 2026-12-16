import { SCREEN } from '../config/constants.js';

const CAPTURE_OPTIONS = {
  // Menos quadros e tamanho limitado: cada espectador recebe uma cópia própria
  // do vídeo, e todas saem da sua internet.
  video: {
    width: { max: SCREEN.maxWidth },
    height: { max: SCREEN.maxHeight },
    frameRate: { max: SCREEN.maxFrameRate },
  },
  // O som de uma aba pode ir junto. O do sistema inteiro não: ele inclui as
  // vozes do jogo, e cada pessoa ouviria a si mesma de volta.
  audio: true,
  systemAudio: 'exclude',
  selfBrowserSurface: 'exclude', // mostrar o próprio jogo daria um túnel infinito
  surfaceSwitching: 'include',
};

// Abre o seletor do navegador. Devolve null se a pessoa desistir.
export async function captureScreen() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia(CAPTURE_OPTIONS);
    // Pede nitidez em vez de fluidez, para dar para ler texto.
    stream.getVideoTracks()[0].contentHint = 'detail';
    return stream;
  } catch (error) {
    if (isUserCancel(error)) return null;
    throw error;
  }
}

// Cancelar e ser bloqueado pelo sistema usam o mesmo nome de erro.
export const isUserCancel = (error) =>
  error.name === 'NotAllowedError' && !/system/i.test(error.message);

export const isCaptureSupported = () => Boolean(navigator.mediaDevices?.getDisplayMedia);

export const getCaptureErrorMessage = (error) =>
  error.name === 'NotAllowedError'
    ? 'Seu sistema não deixa a tela atravessar o véu. Libere a gravação de tela para o navegador.'
    : 'O espelho rachou antes de mostrar sua tela. Tente de novo.';
