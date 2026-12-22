import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeIndianMobile, validateCustomerName, validateEmail, validatePostalCode,
  validateCustomerInputs, hasCustomerInputErrors,
} from "../src/lib/customer-input-validation.ts";

test("accepts valid Indian mobile numbers in common display formats", () => {
  for (const input of ["9876543210", "98765 43210", "98765-43210", "+91 98765 43210", "919876543210", "09876543210", "(+91) 98765-43210"]) {
    assert.equal(normalizeIndianMobile(input), "9876543210", input);
  }
});
test("rejects invalid, incomplete, non-mobile and malformed phone numbers", () => {
  for (const input of ["", "1234567890", "5876543210", "987654321", "98765432100", "+1 9876543210", "91 98765", "98765abc10", "++++++++++", "0000000000", "9"+" ".repeat(25)+"876543210", null, 9876543210]) {
    assert.equal(normalizeIndianMobile(input), null, String(input));
  }
});
test("validates names while allowing Indian scripts and normal punctuation", () => {
  for (const name of ["Aarav Sharma", "O’Connor", "राम शर्मा", "M. K. Sharma", "José"]) assert.equal(validateCustomerName(name), null, name);
  for (const name of ["", "   ", "<script>", "12345", "A".repeat(101), "Name@Home"]) assert.ok(validateCustomerName(name), String(name));
});
test("validates email shape, length and whitespace handling", () => {
  for (const email of ["customer@example.com", "A.B+shop@sub.example.in"]) assert.equal(validateEmail(email), null, email);
  for (const email of ["", "abc", "a@", "@example.com", "a@example", "a..b@example.com", "a@-example.com", "a@example..com", "x".repeat(250)+"@x.com"]) assert.ok(validateEmail(email), email.slice(0,30));
  assert.equal(validateEmail(" customer@example.com "), null);
});
test("requires a six-digit plausible Indian PIN code", () => {
  for (const pin of ["333031", "110001", "400001"]) assert.equal(validatePostalCode(pin), null, pin);
  for (const pin of ["", "33303", "3330310", "33A031", "000000", "033031", " 333031x"]) assert.ok(validatePostalCode(pin), String(pin));
});
test("validates all checkout fields and identifies each invalid field", () => {
  const valid = {customerName:"Aarav Sharma",email:"customer@example.com",phone:"+91 98765-43210",addressLine1:"House 12, Main Road",addressLine2:"Near market",city:"Pilani",state:"Rajasthan",postalCode:"333031"};
  assert.deepEqual(validateCustomerInputs(valid), {});
  const errors = validateCustomerInputs({...valid,customerName:" ",email:"bad",phone:"12345",addressLine1:"",city:"<script>",postalCode:"33303"});
  assert.deepEqual(Object.keys(errors).sort(), ["addressLine1","city","customerName","email","phone","postalCode"].sort());
  assert.equal(hasCustomerInputErrors(errors), true);
  assert.equal(hasCustomerInputErrors({}), false);
});
test("rejects oversized and markup/control characters in address fields", () => {
  const valid = {customerName:"Aarav",email:"a@example.com",phone:"9876543210",addressLine1:"12 Main Road",city:"Pilani",state:"Rajasthan",postalCode:"333031"};
  assert.ok(validateCustomerInputs({...valid,addressLine1:"x".repeat(181)}).addressLine1);
  assert.ok(validateCustomerInputs({...valid,addressLine2:"x".repeat(181)}).addressLine2);
  assert.ok(validateCustomerInputs({...valid,addressLine2:"<img src=x>"}).addressLine2);
  assert.ok(validateCustomerInputs({...valid,city:"Pilani\nRajasthan"}).city);
});
