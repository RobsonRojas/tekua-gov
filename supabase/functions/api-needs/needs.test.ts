import { assertEquals, assertThrows } from "https://deno.land/std@0.168.0/testing/asserts.ts"
import { optionalMessage, parseNewNeed, requireDoor, requireId } from "./needs.ts"

const base = { title: "Telhado", description: "Consertar" }

Deno.test("exige ao menos uma porta", () => {
  assertThrows(() => parseNewNeed(base), Error, "NEED_NO_DOOR")
  assertEquals(parseNewNeed({ ...base, acceptsGift: true }).acceptsGift, true)
})

Deno.test("valores precisam ser positivos e o Preço Duplo completo", () => {
  assertThrows(() => parseNewNeed({ ...base, surrealAmount: 0 }), Error, "NEED_INVALID_AMOUNT")
  assertThrows(() => parseNewNeed({ ...base, brlAmount: "abc" }), Error, "NEED_INVALID_AMOUNT")
  assertThrows(() => parseNewNeed({ ...base, dualBrlAmount: 10 }), Error, "NEED_DUAL_INCOMPLETE")
  assertEquals(parseNewNeed({ ...base, dualBrlAmount: "80", dualSurrealAmount: 30 }).dualBrlAmount, 80)
})

Deno.test("título, descrição, porta, mensagem e id inválidos são recusados", () => {
  assertThrows(() => parseNewNeed({ ...base, title: " ", acceptsGift: true }), Error, "NEED_INVALID_TITLE")
  assertThrows(() => parseNewNeed({ ...base, description: "x".repeat(2001), acceptsGift: true }), Error, "NEED_INVALID_DESCRIPTION")
  assertThrows(() => requireDoor("pix"), Error, "NEED_DOOR_NOT_ACCEPTED")
  assertThrows(() => optionalMessage("x".repeat(501)), Error, "NEED_MESSAGE_TOO_LONG")
  assertThrows(() => requireId("1; drop"), Error, "NEED_NOT_FOUND")
})
