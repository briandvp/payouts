# 📋 Formato para Resumen de Compra - Guía para AI

## Instrucciones para pedirle a una AI (DeepSeek, ChatGPT, etc.)

Puedes usar este prompt para pedirle a una AI que formatee un resumen de compra:

---

## 🎯 Prompt para la AI

```
Necesito que formatees este resumen de compra en el siguiente formato exacto:

Resumen de Compra
Fecha: [FECHA en formato DD/MM/YYYY]
Cliente: [NOMBRE COMPLETO] (DNI [NÚMERO])
Total a Pagar: $[MONTO con formato argentino: puntos para miles, coma para decimales]
Medio de Pago: [MÉTODO] (Nro: [NÚMERO])
Cantidad de Artículos: [NÚMERO] unidades

Lista de Productos:
[PRODUCTO 1] (x[CANTIDAD]) – $[PRECIO] c/u
[PRODUCTO 2] (x[CANTIDAD]) – $[PRECIO] c/u
[PRODUCTO 3] (x[CANTIDAD]) – $[PRECIO]
... (todos los productos)

Descuento Total Aplicado: $[MONTO] (si hay descuentos)

Desglose de Impuestos:
IVA Contenido: $[MONTO]
Otros Impuestos Nacionales Indirectos: $[MONTO]

Comprobante Electrónico:
C.A.E.: [NÚMERO]
Vencimiento: [FECHA]
Número de Comprobante: [NÚMERO]

IMPORTANTE:
- Usa el formato de fecha DD/MM/YYYY
- Usa formato argentino para montos: $107.796,17 (punto para miles, coma para decimales)
- Cada producto debe tener el formato: Nombre del Producto (x2) – $8.199,00 c/u
- Si un producto tiene cantidad 1, puedes omitir "c/u" pero es mejor incluirlo
- Usa guión largo (–) o guión normal (-) para separar producto y precio
- Mantén el orden exacto de las secciones
```

---

## 📝 Ejemplo Completo

```
Resumen de Compra
Fecha: 24/12/2025
Cliente: Gamarra Mamani Martha (DNI 93964259)
Total a Pagar: $107.796,17
Medio de Pago: Mercado Pago (Nro: 139331481128)
Cantidad de Artículos: 46 unidades

Lista de Productos:
Alimento Para Gatos Sabrositos Mix 3Kg (x2) – $8.199,00 c/u
Descuento aplicado: 30% sobre cada unidad (-$2.459,70 c/u)
Aceite Cocinero Girasol 900 Ml (x2) – $3.078,89 c/u
Aceite Cocinero Mezcla 900 Ml (x1) – $2.308,90
Arroz Okita Grano Largo 1 Kg (x1) – $7.989,99
Azúcar Chango 1 Kg (x3) – $1.142,99 c/u
Cacao Nesquik 360 Gr (x1) – $3.397,91
Jabón Líquido para Ropa Querubin Doy Pack 3 lt (x1) – $6.774,79
Dentífrico Colgate Total Whitening 90 gr (x1) – $5.244,20
Detergente Odex Ultra Limón 750 ml (x1) – $2.636,99
Esponja de Acero Okey Estropajo (x1) – $446,49
Fideos La Providencia Rigatti 500 Gr (x1) – $5.295,00
Fideos La Providencia Spaghetti 500 Gr (x1) – $529,00
Insecticida Raid Azul MMx 360/380ml (x1) – $4.800,00
Leche LS Ultra Entera Fortificada con vitaminas 3 Sachet 1L (x2) – $1.774,38 c/u
Mayonesa Hellmann's Doy Pack 475 gr Nva (x1) – $1.736,89
Mostaza Savora Doy Pack 250 gr Nva (x1) – $1.123,99
Pan Dulce Marcolia con frutas 500 Gr (x2) – $2.999,00 c/u
Rollo de Cocina Okey 3x100 Paños LP (x1) – $2.804,48
Sal Dos Estrellas Fina 500 gr (x3) – $561,98 c/u
Sal Anichas Swift 6 Un (x1) – $1.901,99
Salchichas Swift 6 Un (x1) – $1.901,99
Shampoo Dove Regeneración 750 ml (x1) – $9.899,00
Toallas Femeninas Nosotras B/N Curva Max 16 Un (x1) – $6.284,99
Yerba Mate Cbse Hierbas Serranas Lgc 500 Gr (x3) – $1.399,00 c/u

Descuento Total Aplicado: $4.919,40 (30% en alimento para mascotas Sabrositos)

Desglose de Impuestos:
IVA Contenido: $18.708,43
Otros Impuestos Nacionales Indirectos: $0,00

Comprobante Electrónico:
C.A.E.: 75529214342149
Vencimiento: 03/01/2026
Número de Comprobante: 0010090031518
```

---

## 🔑 Puntos Clave del Formato

### 1. **Fechas**
- Formato: `DD/MM/YYYY`
- Ejemplo: `24/12/2025`

### 2. **Montos**
- Formato argentino: punto para miles, coma para decimales
- Ejemplo: `$107.796,17` (no `$107,796.17`)

### 3. **Productos**
- Formato básico: `Nombre del Producto (x2) – $8.199,00 c/u`
- Si cantidad es 1: `Producto (x1) – $5.000,00` (puede omitir c/u)
- Usar guión largo (–) o guión normal (-)

### 4. **Descuentos en Productos**
- Si un producto tiene descuento, agregar en la línea siguiente:
  ```
  Producto (x2) – $8.199,00 c/u
  Descuento aplicado: 30% sobre cada unidad (-$2.459,70 c/u)
  ```

### 5. **Secciones Requeridas**
- ✅ Resumen de Compra (título)
- ✅ Fecha
- ✅ Cliente (con DNI si está disponible)
- ✅ Total a Pagar
- ✅ Medio de Pago (con número si está disponible)
- ✅ Cantidad de Artículos
- ✅ Lista de Productos
- ⚠️ Descuento Total (opcional)
- ⚠️ Desglose de Impuestos (opcional)
- ⚠️ Comprobante Electrónico (opcional)

---

## 💡 Versión Simplificada (Solo Productos)

Si solo necesitas los productos, puedes pedirle a la AI:

```
Formatea esta lista de productos en el siguiente formato:
[Producto] (x[Cantidad]) – $[Precio] c/u

Ejemplo:
Alimento Para Gatos (x2) – $8.199,00 c/u
Aceite Cocinero (x1) – $3.078,89
```

El sistema calculará el total automáticamente.

---

## 🚀 Uso Rápido

1. **Copia el texto del resumen de compra** (de donde venga: email, PDF, etc.)
2. **Pégaselo a la AI** con el prompt de arriba
3. **Copia el resultado formateado**
4. **Pégalo en el sistema** usando el botón "Pegar Resumen"

¡Listo! El sistema extraerá toda la información automáticamente.

