// Nome do erro do navegador → mensagem no tema, dizendo o que fazer.
const MICROPHONE_ERRORS = {
  NotAllowedError:
    'Os espíritos não conseguem ouvir seu microfone. Libere o acesso no ícone ao lado do endereço da página.',
  NotFoundError: 'Nenhum microfone foi encontrado nestas terras. Conecte um e tente de novo.',
  NotReadableError: 'Outra criatura prendeu seu microfone. Feche o programa que o está usando.',
  InsecureContext: 'A voz só atravessa caminhos seguros. Abra o jogo por HTTPS ou localhost.',
};

export const getMicrophoneErrorMessage = (error) =>
  MICROPHONE_ERRORS[error.name] ?? 'Seu microfone se calou sem explicação. Tente ligá-lo de novo.';
