// SPDX-License-Identifier: MIT

/// Campus marketplace escrow — MUBA Hacks 2026, Sui Track 01 (Payments & Stablecoins).
///
/// Flow:
/// 1. Buyer calls `create_escrow`, locking a stablecoin payment for a named seller.
/// 2. Seller ships the item off-chain.
/// 3a. Buyer calls `confirm_receipt`   -> funds release to the seller.
/// 3b. Seller calls `refund_buyer`     -> funds return to the buyer (e.g. out of stock).
/// 3c. Past `deadline_ms` with no action, seller calls `claim_timeout` to release
///     the funds to themselves — protects the seller from a buyer who goes silent
///     after actually receiving the item.
///
/// Deliberately out of scope for the hackathon MVP: third-party dispute arbitration.
/// Worth a line in the pitch as a "next step" rather than something to build this week.
module campus_escrow::escrow;

use sui::balance::Balance;
use sui::coin::{Self, Coin};
use sui::clock::Clock;
use sui::event;
use std::string::String;

// === Error codes ===
const ENotBuyer: u64 = 0;
const ENotSeller: u64 = 1;
const EDeadlineNotPassed: u64 = 2;
const EDeadlineInPast: u64 = 3;

// === Object ===

/// A single escrowed payment. Shared so both buyer and seller can act on it.
/// `T` only ever appears through `Balance<T>`, so it stays phantom here.
public struct Escrow<phantom T> has key {
    id: UID,
    buyer: address,
    seller: address,
    item: String,
    balance: Balance<T>,
    deadline_ms: u64,
}

// === Events ===
// Reason codes: 0 = buyer confirmed, 1 = seller refunded, 2 = timeout claimed.

public struct EscrowCreated has copy, drop {
    escrow_id: ID,
    buyer: address,
    seller: address,
    item: String,
    amount: u64,
    deadline_ms: u64,
}

public struct EscrowReleased has copy, drop {
    escrow_id: ID,
    to: address,
    amount: u64,
    reason: u8,
}

// === Public functions ===

/// Buyer locks `payment` for `seller`. `deadline_ms` is an absolute
/// `Clock` timestamp (ms) after which the seller can claim the funds if the
/// buyer never confirms receipt or the seller never issues a refund.
public fun create_escrow<T>(
    payment: Coin<T>,
    seller: address,
    item: String,
    deadline_ms: u64,
    clock: &Clock,
    ctx: &mut TxContext,
) {
    assert!(deadline_ms > clock.timestamp_ms(), EDeadlineInPast);

    let escrow = Escrow<T> {
        id: object::new(ctx),
        buyer: ctx.sender(),
        seller,
        item,
        balance: coin::into_balance(payment),
        deadline_ms,
    };

    event::emit(EscrowCreated {
        escrow_id: object::id(&escrow),
        buyer: escrow.buyer,
        seller: escrow.seller,
        item: escrow.item,
        amount: escrow.balance.value(),
        deadline_ms,
    });

    transfer::share_object(escrow);
}

/// Buyer confirms the item arrived — releases the locked funds to the seller.
public fun confirm_receipt<T>(escrow: Escrow<T>, ctx: &mut TxContext) {
    assert!(ctx.sender() == escrow.buyer, ENotBuyer);
    let seller = escrow.seller;
    release(escrow, seller, 0, ctx);
}

/// Seller voluntarily refunds the buyer (e.g. item turned out unavailable).
public fun refund_buyer<T>(escrow: Escrow<T>, ctx: &mut TxContext) {
    assert!(ctx.sender() == escrow.seller, ENotSeller);
    let buyer = escrow.buyer;
    release(escrow, buyer, 1, ctx);
}

/// Past the deadline with no confirmation or refund, the seller claims the
/// funds directly.
public fun claim_timeout<T>(escrow: Escrow<T>, clock: &Clock, ctx: &mut TxContext) {
    assert!(ctx.sender() == escrow.seller, ENotSeller);
    assert!(clock.timestamp_ms() >= escrow.deadline_ms, EDeadlineNotPassed);
    let seller = escrow.seller;
    release(escrow, seller, 2, ctx);
}

// === Internal ===

fun release<T>(escrow: Escrow<T>, to: address, reason: u8, ctx: &mut TxContext) {
    let escrow_id = object::id(&escrow);
    let Escrow { id, balance, buyer: _, seller: _, item: _, deadline_ms: _ } = escrow;
    id.delete();

    let amount = balance.value();
    transfer::public_transfer(coin::from_balance(balance, ctx), to);

    event::emit(EscrowReleased { escrow_id, to, amount, reason });
}

// === Tests ===

#[test_only]
use sui::test_scenario::{Self as ts, Scenario};
#[test_only]
use sui::sui::SUI;
#[test_only]
use std::string;

#[test_only]
fun mint_for_testing(amount: u64, ts: &mut Scenario): Coin<SUI> {
    coin::mint_for_testing<SUI>(amount, ts.ctx())
}

#[test]
fun test_confirm_releases_to_seller() {
    let buyer = @0xB;
    let seller = @0xA;
    let mut ts = ts::begin(buyer);

    let clock = sui::clock::create_for_testing(ts.ctx());
    let payment = mint_for_testing(1000, &mut ts);
    create_escrow(
        payment, seller, string::utf8(b"Used calculus textbook"),
        1_000_000, &clock, ts.ctx(),
    );

    ts.next_tx(buyer);
    let escrow = ts::take_shared<Escrow<SUI>>(&ts);
    confirm_receipt(escrow, ts.ctx());

    ts.next_tx(seller);
    let received = ts::take_from_sender<Coin<SUI>>(&ts);
    assert!(received.value() == 1000, 0);
    received.burn_for_testing();

    clock.destroy_for_testing();
    ts.end();
}

#[test]
#[expected_failure(abort_code = ENotSeller)]
fun test_only_seller_can_claim_timeout() {
    let buyer = @0xB;
    let seller = @0xA;
    let mut ts = ts::begin(buyer);

    let mut clock = sui::clock::create_for_testing(ts.ctx());
    let payment = mint_for_testing(1000, &mut ts);
    create_escrow(
        payment, seller, string::utf8(b"Used calculus textbook"),
        1000, &clock, ts.ctx(),
    );
    clock.increment_for_testing(2000);

    ts.next_tx(buyer);
    let escrow = ts::take_shared<Escrow<SUI>>(&ts);
    claim_timeout(escrow, &clock, ts.ctx()); // buyer isn't the seller -> aborts

    clock.destroy_for_testing();
    ts.end();
}

#[test]
fun test_seller_can_claim_after_timeout() {
    let buyer = @0xB;
    let seller = @0xA;
    let mut ts = ts::begin(buyer);

    let mut clock = sui::clock::create_for_testing(ts.ctx());
    let payment = mint_for_testing(500, &mut ts);
    create_escrow(
        payment, seller, string::utf8(b"Second-hand lab coat"),
        1000, &clock, ts.ctx(),
    );
    clock.increment_for_testing(2000);

    ts.next_tx(seller);
    let escrow = ts::take_shared<Escrow<SUI>>(&ts);
    claim_timeout(escrow, &clock, ts.ctx());

    ts.next_tx(seller);
    let received = ts::take_from_sender<Coin<SUI>>(&ts);
    assert!(received.value() == 500, 0);
    received.burn_for_testing();

    clock.destroy_for_testing();
    ts.end();
}
