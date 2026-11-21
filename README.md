# Calculadora Gamezera

Programa do Windows (janela própria, sem navegador nem servidor) com duas funções:

- **Parcelas:** digita o valor à vista e mostra Pix, débito e crédito de 1x a 12x com a taxa da InfinitePay
  já repassada (você recebe o valor à vista cheio). Clicar numa linha copia o texto para mandar ao cliente.
- **Troca:** custo do seu item + volta do cliente (Pix, débito ou cartão em até 12x, repassando a taxa ou não)
  + por quanto vai vender o item que entrou (e gastos extras) → lucro total da troca.

Fórmula do parcelamento: `total = à vista ÷ (1 − taxa)`, com a parcela arredondada para cima no centavo.

## Taxas

Padrão: InfinitePay, faixa "Até R$ 20 mil/mês", recebimento em 1 dia útil (infinitepay.io/taxas, nov/2026).
- **Maquininha:** Visa/Master e Elo/Amex separados (débito + crédito 1x a 12x).
- **Link de pagamento:** tabela de entrada ("a partir de 4,20%"), igual para todas as bandeiras, sem débito.
  Na aba Parcelas, escolha **Maquininha** ou **Link de pagamento**.
Dá para editar na aba **Taxas** (Visa/Master, Elo/Amex e Link); fica salvo no PC (pasta `.dados`).

## Abrir

Atalho **Calculadora Gamezera** na Área de Trabalho e no Menu Iniciar (roda `pythonw calculadora.pyw`, sem console).
Para fixar na barra de tarefas: abra a calculadora, clique com o botão direito no ícone dela na barra → **Fixar na barra de tarefas**.
Se trocar de PC/usuário ou reinstalar o Python, recrie os atalhos com
`powershell -ExecutionPolicy Bypass -File criar_atalho.ps1` (o atalho e o programa usam o mesmo AppUserModelID
`Gamezera.Calculadora`, senão a janela aparece como "Python" e não fixa).
A janela usa o WebView2 do Windows via **pywebview**, instalado em `.vendor/`
(`python -m pip install --target .vendor pywebview`). Erros vão para `erro.log`.
