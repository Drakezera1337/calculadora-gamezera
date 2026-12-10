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

### Plano Bronze x Prata x Ouro

Na aba **Taxas → Meu plano** escolha Bronze, Prata ou Ouro. Os preços para o cliente são **sempre** os da tabela Bronze
(até R$ 20 mil/mês). Nos planos Prata (acima de R$ 20 mil/mês) e Ouro (acima de R$ 40 mil/mês), cada parcela mostra **"Digite na maquininha"**:
o valor a digitar, com juros para o cliente, para as parcelas continuarem iguais às da Bronze.
Conta: `digitar = total Bronze × (1 − taxa do seu plano)`, que é exatamente o que você recebe.
Ex.: R$ 2.800 em 12x → cliente paga 12x de R$ 266,37; na Prata digite R$ 2.872,96 (+R$ 72,96); no Ouro, R$ 2.890,86 (+R$ 90,86).
A aba Troca também usa a taxa real do plano.

## Entrega

Aba **Entrega**: preço da gasolina, consumo do veículo (km/l) e km total da viagem (com opção de somar a volta).
Taxa = `km ÷ km/l × preço do litro`, arredondada para cima no centavo. Os valores ficam salvos no aparelho.

## Abrir

Atalho **Calculadora Gamezera** na Área de Trabalho e no Menu Iniciar (roda `pythonw calculadora.pyw`, sem console).
Para fixar na barra de tarefas: abra a calculadora, clique com o botão direito no ícone dela na barra → **Fixar na barra de tarefas**.
Se trocar de PC/usuário ou reinstalar o Python, recrie os atalhos com
`powershell -ExecutionPolicy Bypass -File criar_atalho.ps1` (o atalho e o programa usam o mesmo AppUserModelID
`Gamezera.Calculadora`, senão a janela aparece como "Python" e não fixa).
A janela usa o WebView2 do Windows via **pywebview**, instalado em `.vendor/`
(`python -m pip install --target .vendor pywebview`). Erros vão para `erro.log`.
