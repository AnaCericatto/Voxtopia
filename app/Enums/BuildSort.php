<?php

namespace App\Enums;

/** The orders of the search page. The same three words are the `sort` of the address and a TypeScript union. */
enum BuildSort: string
{
    case Newest = 'newest';
    case Liked = 'liked';
    case Blocks = 'blocks';
}
