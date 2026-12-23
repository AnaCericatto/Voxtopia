<?php

namespace App\Support\Ai;

use InvalidArgumentException;

/**
 * What a call costs, in whole micro-dollars (1 USD = 1,000,000). The prices are per million tokens and
 * come from config/ai.php. Integers all the way: a float would drift, and a budget must add up exactly.
 */
final readonly class AiPrices
{
    private const TOKENS_PER_PRICE = 1_000_000;

    public function __construct(
        public int $inputMicroUsdPerMillion,
        public int $outputMicroUsdPerMillion,
        public int $maxInputTokens,
        public int $maxOutputTokens,
    ) {}

    public static function fromConfig(): self
    {
        return new self(
            config()->integer('ai.prices.input_micro_usd_per_million'),
            config()->integer('ai.prices.output_micro_usd_per_million'),
            config()->integer('ai.limits.max_input_tokens'),
            config()->integer('ai.limits.max_output_tokens'),
        );
    }

    /**
     * The cost of a call, rounded **up** to a whole micro-dollar: a price that rounds down would let
     * thousands of tiny calls cost nothing.
     */
    public function cost(int $inputTokens, int $outputTokens): int
    {
        if ($inputTokens < 0 || $outputTokens < 0) {
            throw new InvalidArgumentException('A number of tokens cannot be negative.');
        }

        return $this->ceilDivide($inputTokens * $this->inputMicroUsdPerMillion)
            + $this->ceilDivide($outputTokens * $this->outputMicroUsdPerMillion);
    }

    /**
     * The most one call can cost: it reads the most it may and writes the most it may. This is what is
     * reserved before the call.
     */
    public function worstCase(): int
    {
        return $this->cost($this->maxInputTokens, $this->maxOutputTokens);
    }

    private function ceilDivide(int $micro): int
    {
        return intdiv($micro + self::TOKENS_PER_PRICE - 1, self::TOKENS_PER_PRICE);
    }
}
